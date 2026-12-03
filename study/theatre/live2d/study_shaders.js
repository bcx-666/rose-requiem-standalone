export const meshVertex = `#version 300 es
layout(location=0) in vec2 position;
layout(location=1) in vec2 rest;
uniform vec2 resolution;
uniform vec4 crop;
uniform bool stationary;
out highp vec2 restXY;

void main() {
  vec2 xy = position;
  restXY = rest;
  if (stationary) {
    vec2 corners[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1),
                              vec2(0,1), vec2(1,0), vec2(1,1));
    xy = mix(crop.xy, crop.zw, corners[gl_VertexID]);
    restXY = xy;
  }
  gl_Position = vec4(2.0 * xy / resolution * vec2(1,-1) + vec2(-1,1), 0, 1);
}`;

export const meshFragment = `#version 300 es
precision highp float;
precision highp int;
in highp vec2 restXY;
uniform vec2 resolution;
uniform vec4 crop;
uniform highp sampler2D art;
uniform highp sampler2D clipMask;
uniform highp sampler2D lampRatio;
uniform ivec2 atlasOrigin;
uniform bool stationary;
uniform bool floatLinear;
uniform bool clipped;
uniform float lamp;
uniform float opacity8;
uniform int mode;
out vec4 color;

vec4 premultipliedPixel(ivec2 xy) {
  vec4 pixel = texelFetch(art, xy, 0);
  return vec4(pixel.rgb * pixel.a, pixel.a);
}

vec4 artPixel() {
  vec2 xy = restXY - crop.xy;
  if (stationary) return texelFetch(art, atlasOrigin + ivec2(xy), 0);

  // Premultiply before interpolation without reducing the products to eight bits.
  ivec2 last = textureSize(art, 0) - 1;
  vec2 coord = clamp(xy - 0.5, vec2(0), vec2(last));
  ivec2 low = ivec2(coord);
  ivec2 high = min(low + 1, last);
  vec2 f = fract(coord);
  vec4 rowA = mix(premultipliedPixel(low), premultipliedPixel(ivec2(high.x, low.y)), f.x);
  vec4 rowB = mix(premultipliedPixel(ivec2(low.x, high.y)), premultipliedPixel(high), f.x);
  vec4 p = mix(rowA, rowB, f.y);
  return vec4(p.a > 0.0 ? p.rgb / p.a : vec3(0), p.a);
}

vec3 ratioPixel() {
  if (stationary) return texelFetch(lampRatio, ivec2(restXY), 0).rgb;
  if (floatLinear) return texture(lampRatio, restXY / resolution).rgb;

  ivec2 last = textureSize(lampRatio, 0) - 1;
  vec2 coord = clamp(restXY - 0.5, vec2(0), vec2(last));
  ivec2 low = ivec2(coord);
  ivec2 high = min(low + 1, last);
  vec2 f = fract(coord);
  vec3 rowA = mix(texelFetch(lampRatio, low, 0).rgb,
                  texelFetch(lampRatio, ivec2(high.x, low.y), 0).rgb, f.x);
  vec3 rowB = mix(texelFetch(lampRatio, ivec2(low.x, high.y), 0).rgb,
                  texelFetch(lampRatio, high, 0).rgb, f.x);
  return mix(rowA, rowB, f.y);
}

vec3 linear(vec3 s) {
  return mix(pow((s + 0.055) / 1.055, vec3(2.4)), s / 12.92, lessThanEqual(s, vec3(0.04045)));
}

vec3 srgb(vec3 l) {
  l = clamp(l, 0.0, 1.0);
  return mix(1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, 12.92 * l,
             lessThanEqual(l, vec3(0.0031308)));
}

void main() {
  vec4 pixel = artPixel();
  float raw8 = roundEven(pixel.a * 255.0);
  if (mode == 1) {
    color = vec4(raw8 / 255.0, 0, 0, 1);
    return;
  }

  float mask8 = clipped ? roundEven(texelFetch(clipMask, ivec2(gl_FragCoord.xy), 0).r * 255.0) : 255.0;
  float cut8 = floor((raw8 * mask8 + 127.0) / 255.0);
  float effective8 = floor((cut8 * opacity8 + 127.0) / 255.0);
  if (mode == 2) {
    color = vec4(vec3(raw8, mask8, effective8) / 255.0, 1);
    return;
  }
  if (effective8 == 0.0) discard;
  vec3 rgb = pixel.rgb;
  if (lamp < 1.0) rgb = srgb(linear(rgb) * mix(ratioPixel(), vec3(1), lamp));
  rgb = roundEven(clamp(rgb, 0.0, 1.0) * 255.0) / 255.0;
  color = vec4(rgb, effective8 / 255.0);
}`;

export const screenVertex = `#version 300 es
out vec2 screenUV;
void main() {
  vec2 xy = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  screenUV = vec2(xy.x, 1.0 - xy.y);
  gl_Position = vec4(xy * 2.0 - 1.0, 0, 1);
}`;

export const screenFragment = `#version 300 es
precision highp float;
in vec2 screenUV;
uniform sampler2D scene;
uniform vec2 resolution;
uniform vec4 framing;
uniform float lightning;
out vec4 color;
void main() {
  vec2 xy = (framing.xy + screenUV * framing.zw) / resolution;
  vec2 uv = vec2(xy.x, 1.0 - xy.y);
  vec2 texel = 1.0 / resolution;
  vec3 c = texture(scene, uv).rgb;
  vec3 n = texture(scene, uv + vec2(0.0, -texel.y)).rgb;
  vec3 s = texture(scene, uv + vec2(0.0,  texel.y)).rgb;
  vec3 w = texture(scene, uv + vec2(-texel.x, 0.0)).rgb;
  vec3 e = texture(scene, uv + vec2( texel.x, 0.0)).rgb;
  vec3 mn = min(c, min(min(n, s), min(w, e)));
  vec3 mx = max(c, max(max(n, s), max(w, e)));
  float amp = clamp(min(mn.g, 1.0 - mx.g) / max(mx.g, 1e-4), 0.0, 1.0);
  float weight = -0.115 * sqrt(amp);
  vec3 sharpened = clamp((c + weight * (n + s + w + e)) / (1.0 + 4.0 * weight), 0.0, 1.0);
  float windowGlow = exp(-2.4 * xy.x) * (1.0 - 0.64 * xy.y);
  vec3 flash = sharpened + vec3(0.31, 0.39, 0.55) * windowGlow * lightning * (1.0 - sharpened);
  color = vec4(flash, 1);
}`;

export const particleVertex = `#version 300 es
layout(location=0) in vec3 shape;
layout(location=1) in vec4 tint;
layout(location=2) in float angle;
uniform vec4 framing;
uniform float scale;
out vec4 glow;
out float rotation;
void main() {
  vec2 xy = (shape.xy - framing.xy) / framing.zw;
  gl_Position = vec4(xy * vec2(2,-2) + vec2(-1,1), 0, 1);
  gl_PointSize = max(1.0, shape.z * scale);
  glow = tint;
  rotation = angle;
}`;

export const particleFragment = `#version 300 es
precision highp float;
in vec4 glow;
in float rotation;
out vec4 color;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float falloff;
  if (rotation < 0.0) {
    falloff = pow(max(0.0, 1.0 - length(p)), 1.6);
  } else {
    float c = cos(rotation), s = sin(rotation);
    p = mat2(c, -s, s, c) * p;
    float edge = length(p * vec2(1.0, 1.7)) + 0.15 * p.x;
    falloff = 1.0 - smoothstep(0.7, 0.94, edge);
    falloff *= 0.75 + 0.25 * sin(p.x * 2.2 + 1.3);
  }
  color = vec4(glow.rgb, glow.a * falloff);
}`;
