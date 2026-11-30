"""Geometry of the private-room assets consumed by the visual novel and walker."""

from collections import deque
from math import cos, radians, sin
from pathlib import Path
from statistics import median
import unittest

from PIL import Image, ImageChops, ImageDraw, ImageStat


ASSETS = Path(__file__).resolve().parents[1] / "study" / "assets"
ART = ASSETS / "room"
CHAR = ASSETS / "character-restricted"


class RoomArtTests(unittest.TestCase):
    def test_pose_sheets_have_four_unclipped_rgba_frames(self):
        for pose in ("fireside_sit", "tea_sip", "bed_sleep"):
            path = CHAR / "poses" / f"chibi_pose_{pose}_sheet.webp"
            with self.subTest(pose=pose), Image.open(path) as art:
                self.assertEqual((art.format, art.mode, art.size), ("WEBP", "RGBA", (1024, 1024)))
                alpha = art.getchannel("A")
                self.assertEqual(alpha.getextrema(), (0, 255))
                for frame in range(4):
                    with self.subTest(frame=frame):
                        x, y = 512 * (frame % 2), 512 * (frame // 2)
                        bounds = alpha.crop((x, y, x + 512, y + 512)).getbbox()
                        self.assertIsNotNone(bounds)
                        left, top, right, bottom = bounds
                        self.assertGreater(min(left, top, 512 - right, 512 - bottom), 0)

    def test_pose_overlays_have_transparency_and_match_the_stage_aspect_ratios(self):
        overlays = {
            "fireside_chair_front": (98, 130),
            "tea_chair_front": (212, 168),
            "bed_quilt_front": (216, 170),
        }
        for overlay, (width, height) in overlays.items():
            path = ART / "props" / f"overlay_{overlay}.webp"
            with self.subTest(overlay=overlay), Image.open(path) as art:
                self.assertEqual((art.format, art.mode), ("WEBP", "RGBA"))
                self.assertEqual(art.getchannel("A").getextrema(), (0, 255))
                self.assertEqual(art.width * height, art.height * width)

    def test_ui_cutouts_have_their_production_sizes_and_clear_margins(self):
        sizes = {
            "frame_9slice": (1024, 1024), "nameplate_ribbon": (768, 192),
            "button_plate": (896, 192), "button_plate_hover": (896, 192),
            "crest_top": (640, 160), "divider_ornament": (768, 96),
            "close_medallion": (192, 192), "wax_seal_btn": (256, 256),
            "corner_lace": (256, 256), "quill_icon": (128, 128),
        }
        for name, size in sizes.items():
            with self.subTest(name=name), Image.open(ART / "ui" / f"ui_{name}.webp") as art:
                self.assertEqual((art.format, art.mode, art.size), ("WEBP", "RGBA", size))
                alpha = art.getchannel("A")
                self.assertEqual(alpha.getextrema(), (0, 255))
                left, top, right, bottom = alpha.getbbox()
                self.assertGreater(min(left, top, art.width - right, art.height - bottom), 0)
                if name == "frame_9slice":
                    self.assertIsNone(alpha.crop((240, 240, 784, 784)).getbbox())

    def test_ui_frame_and_horizontal_plates_have_matching_opposite_caps(self):
        for name in ("frame_9slice", "nameplate_ribbon", "button_plate", "button_plate_hover"):
            with self.subTest(name=name), Image.open(ART / "ui" / f"ui_{name}.webp") as art:
                flips = [Image.Transpose.FLIP_LEFT_RIGHT]
                if name == "frame_9slice":
                    flips.append(Image.Transpose.FLIP_TOP_BOTTOM)
                mask = art.getchannel("A").point(lambda a: 255 if a > 0 else 0)
                rgb = art.convert("RGB")
                for flip in flips:
                    alpha_diff = ImageChops.difference(art.getchannel("A"), art.transpose(flip).getchannel("A"))
                    self.assertEqual(alpha_diff.getextrema(), (0, 0), flip.name)
                    rgb_diff = ImageChops.difference(rgb, art.transpose(flip).convert("RGB"))
                    stat = ImageStat.Stat(rgb_diff, mask=mask)
                    if name == "frame_9slice":
                        self.assertEqual(stat.extrema, [(0, 0)] * 3, flip.name)
                    else:
                        self.assertTrue(all(rms <= 3.0 for rms in stat.rms), (name, stat.rms))
                        self.assertTrue(all(hi <= 20 for _, hi in stat.extrema), (name, stat.extrema))
        with Image.open(ART / "ui/ui_button_plate.webp") as rest, Image.open(ART / "ui/ui_button_plate_hover.webp") as hover:
            self.assertIsNone(ImageChops.difference(rest.getchannel("A"), hover.getchannel("A")).getbbox())

    def test_decoded_ui_textiles_have_zero_wrap_rms_in_every_channel(self):
        for name in ("damask", "velvet_linen"):
            with self.subTest(name=name), Image.open(ART / "ui" / f"ui_{name}_tile.webp") as tile:
                self.assertEqual((tile.format, tile.mode, tile.size), ("WEBP", "RGB", (512, 512)))
                w, h = tile.size
                for edge, opposite in [
                    ((0, 0, 1, h), (w - 1, 0, w, h)),
                    ((0, 0, w, 1), (0, h - 1, w, h)),
                ]:
                    differences = ImageChops.difference(tile.crop(edge), tile.crop(opposite))
                    self.assertEqual(ImageStat.Stat(differences).rms, [0, 0, 0])

    def test_wave_two_scene_and_card_formats(self):
        scenes = ("vanity_table_bg", "fortune_table_bg", "wardrobe_interior_bg")
        cards = ("fortune_card_back", "fortune_card_front_frame")
        for names, size in ((scenes, (1536, 1024)), (cards, (512, 768))):
            for name in names:
                with self.subTest(name=name), Image.open(ART / "props" / "wave2" / f"{name}.webp") as art:
                    art.load()
                    self.assertEqual((art.format, art.mode, art.size), ("WEBP", "RGB", size))

    def test_wave_two_props_keep_transparent_margins_and_placement(self):
        vanity = ("perfume_damask", "perfume_white_rose", "perfume_cedar", "perfume_tuberose",
                  "vanity_hand_mirror", "vanity_sachet")
        emblems = ("emblem_rose", "emblem_white_blossom", "emblem_hearth_gold", "emblem_moon_herb")
        wardrobe = ("outfit_crimson_cape", "outfit_lace_shawl", "outfit_rose_brooch", "outfit_brass_lantern")
        for name in vanity + emblems + wardrobe:
            side = 256 if name in emblems else 384
            with self.subTest(name=name), Image.open(ART / "props" / "wave2" / f"{name}.webp") as art:
                self.assertEqual((art.format, art.mode, art.size), ("WEBP", "RGBA", (side, side)))
                alpha = art.getchannel("A")
                self.assertEqual(alpha.getextrema(), (0, 255))
                left, top, right, bottom = alpha.getbbox()
                self.assertGreater(min(left, top, side - right, side - bottom), 0)
                self.assertLessEqual(abs(left + right - side), 2)
                if name in vanity:
                    self.assertEqual(bottom, 352)
                else:
                    self.assertLessEqual(abs(top + bottom - side), 2)

    def test_wave_one_scene_and_cover_formats(self):
        scenes = ("tea_table_bg", "gramophone_stage_bg", "bookshelf_bg", "storybook_open_bg")
        records = [f"vinyl_cover_{key}" for key in ("rain", "hearth", "moon", "rose")]
        books = [f"book_cover_{key}" for key in ("letter", "music", "winter")]
        for names, dimensions in ((scenes, (1536, 1024)), (records, (512, 512)), (books, (448, 640))):
            for name in names:
                with self.subTest(name=name), Image.open(ART / "props" / f"{name}.webp") as art:
                    art.load()
                    self.assertEqual((art.format, art.mode, art.size), ("WEBP", "RGB", dimensions))

    def test_wave_one_tableware_has_clear_padding_and_a_shared_baseline(self):
        cups = [f"tea_cup_{key}" for key in ("damask", "earl", "oolong")]
        desserts = [f"tea_dessert_{key}" for key in ("macaron", "scone", "pear")]
        for name in cups + desserts:
            with self.subTest(name=name), Image.open(ART / "props" / f"{name}.webp") as art:
                self.assertEqual((art.format, art.mode, art.size), ("WEBP", "RGBA", (384, 384)))
                alpha = art.getchannel("A")
                self.assertEqual(alpha.getextrema(), (0, 255))
                left, top, right, bottom = alpha.getbbox()
                self.assertGreater(min(left, top, 384 - right), 0)
                self.assertLessEqual(abs((left + right) / 2 - 192), 1)
                self.assertEqual(bottom, 352)

    def test_wave_one_vinyl_spindle_and_outer_edge_are_concentric(self):
        with Image.open(ART / "props" / "vinyl_disc.webp") as disc:
            self.assertEqual((disc.format, disc.mode, disc.size), ("WEBP", "RGBA", (512, 512)))
            alpha = disc.getchannel("A")
        self.assertEqual(alpha.getextrema(), (0, 255))
        self.assertEqual(alpha.getpixel((256, 256)), 0)
        left, top, right, bottom = alpha.point(lambda a: 255 if a >= 128 else 0).getbbox()
        self.assertEqual((left + right, top + bottom), (512, 512))

        hole = {(256, 256)}
        todo = deque(hole)
        while todo:
            x, y = todo.popleft()
            for pt in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                if pt not in hole and alpha.getpixel(pt) < 128:
                    self.assertLess(max(abs(value - 256) for value in pt), 24)
                    hole.add(pt)
                    todo.append(pt)
        for axis in (0, 1):
            center = sum(pt[axis] + 0.5 for pt in hole) / len(hole)
            self.assertAlmostEqual(center, 256, delta=0.5)

        radii = []
        for degree in range(360):
            dx, dy = cos(radians(degree)), sin(radians(degree))
            for radius in range(255, 127, -1):
                pt = (int(256 + radius * dx), int(256 + radius * dy))
                if alpha.getpixel(pt) >= 128:
                    radii.append(radius)
                    break
        self.assertEqual(len(radii), 360)
        self.assertLessEqual(max(radii) - min(radii), 2)

    def test_expression_edits_share_original_silhouette_and_crop(self):
        with Image.open(CHAR / "portraits" / "heroine_room_portrait_v2_painterly.webp") as base:
            self.assertEqual((base.mode, base.size), ("RGBA", (1280, 1600)))
            alpha = base.getchannel("A")
            self.assertEqual(alpha.getbbox()[3], 1600)
            base_rgb = base.convert("RGB")
            outside = Image.new("L", base.size, 255)
            ImageDraw.Draw(outside).rectangle((435, 310, 785, 600), fill=0)
            for mood in ("sleep", "smile", "curious"):
                with self.subTest(mood=mood), Image.open(CHAR / "portraits" / f"heroine_room_portrait_v2_{mood}.webp") as art:
                    self.assertEqual((art.mode, art.size), (base.mode, base.size))
                    self.assertIsNone(ImageChops.difference(alpha, art.getchannel("A")).getbbox())
                    delta = ImageChops.difference(base_rgb, art.convert("RGB"))
                    out_stat = ImageStat.Stat(delta, mask=outside)
                    self.assertTrue(all(rms <= 2.0 for rms in out_stat.rms), (mood, out_stat.rms))
                    self.assertTrue(all(hi <= 24 for _, hi in out_stat.extrema), (mood, out_stat.extrema))
                    r, g, b = delta.split()
                    peak = ImageChops.lighter(ImageChops.lighter(r, g), b)
                    changed = peak.point(lambda v: 255 if v > 24 else 0).getbbox()
                    self.assertIsNotNone(changed)
                    x0, y0, x1, y1 = changed
                    self.assertTrue(435 <= x0 < x1 <= 785 and 310 <= y0 < y1 <= 600)
                    for region in [(465, 397, 610, 505), (617, 350, 765, 465), (589, 502, 702, 580)]:
                        self.assertIsNotNone(delta.crop(region).getbbox())
                    self.assertGreaterEqual(peak.crop((589, 502, 702, 580)).getextrema()[1], 80)

    def test_three_distinct_steps_share_a_foot_line_and_head_anchor_in_each_direction(self):
        with Image.open(CHAR / "chibi" / "heroine_chibi_v4_walk_sheet.webp") as art:
            self.assertEqual((art.mode, art.size), ("RGBA", (960, 1280)))
            for row in range(4):
                steps = set()
                for col in range(3):
                    with self.subTest(direction=row, step=col):
                        x, y = 320 * col, 320 * row
                        cell = art.crop((x, y, x + 320, y + 320))
                        steps.add(cell.tobytes())
                        alpha = cell.getchannel("A")
                        self.assertEqual(alpha.getextrema()[0], 0)
                        silhouette = alpha.point(lambda a: 255 if a > 15 else 0)
                        left, top, right, bottom = silhouette.getbbox()
                        self.assertEqual(bottom, 315)
                        self.assertTrue(10 < top < 26 and 65 < left < right < 255)
                        centers = []
                        for scan in range(65, 125):
                            a, _, b, _ = silhouette.crop((0, scan, 320, scan + 1)).getbbox()
                            centers.append((a + b - 1) / 2)
                        self.assertLessEqual(abs(median(centers) - 160), 2)
                self.assertEqual(len(steps), 3)
