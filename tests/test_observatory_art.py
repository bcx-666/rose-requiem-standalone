"""Image and geometry contracts for the Brass Observatory asset library."""

import json
from pathlib import Path
import unittest

from PIL import Image, ImageChops, ImageDraw, ImageStat


ART = Path(__file__).resolve().parents[1] / "study" / "assets" / "observatory"
SCENES = {
    "obs_stage_bg": (2560, 1440),
    "obs_scroll_bg": (1536, 1024),
    "obs_poster_bg": (1080, 1920),
    "prop_obs_armillary_left": (512, 640),
    "prop_obs_telescope_right": (512, 640),
}
RGB_SCENES = {"obs_stage_bg", "obs_scroll_bg", "obs_poster_bg"}
WHEEL = {
    "wheel_outer_bezel": (1024, 1024),
    "wheel_inner_dial": (1024, 1024),
    "wheel_cardinal_compass": (1024, 1024),
    "wheel_alidade_pointer": (1024, 128),
    "wheel_center_rose_hub": (384, 384),
}
MOONS = dict.fromkeys(
    ("moon_01_new", "moon_02_waxing_crescent", "moon_03_first_quarter", "moon_04_waxing_gibbous",
     "moon_05_full", "moon_06_waning_gibbous", "moon_07_last_quarter", "moon_08_waning_crescent"),
    (512, 512),
)
PLANETS = {
    f"planet_{name}": (384, 384)
    for name in ("sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto")
}
ZODIAC = {
    f"zodiac_{index:02d}_{name}": (512, 512)
    for index, name in enumerate(
        ("aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio",
         "sagittarius", "capricorn", "aquarius", "pisces"), 1
    )
}
UI = {
    "obs_panel_9slice": (768, 768),
    "obs_tile_frame": (960, 538),
    "obs_archive_card_frame": (960, 545),
    "obs_mode_crest": (640, 240),
    "obs_mode_crest_active": (640, 240),
    "obs_badge_plaque": (960, 288),
    "obs_input_frame": (960, 192),
    "obs_epigram_frame": (960, 210),
    "obs_whisper_scroll": (960, 224),
    "obs_button_plate": (896, 192),
    "obs_button_plate_hover": (896, 192),
    "obs_slot_medallion": (512, 512),
    "obs_divider_ornament": (768, 96),
    "obs_corner_filigree": (256, 256),
    "obs_wax_seal_btn": (256, 256),
    "obs_ritual_card_frame": (960, 520),
    "obs_table_header_bar": (960, 128),
    "obs_retrograde_badge": (192, 192),
    "obs_chrome_btn": (512, 144),
    "obs_chrome_btn_hover": (512, 144),
    "obs_scrubber_frame": (768, 768),
    "obs_scrubber_btn": (320, 112),
    "obs_scrubber_btn_active": (320, 112),
    "obs_panel_tab": (448, 128),
    "obs_panel_tab_active": (448, 128),
    "obs_secondary_btn": (512, 144),
    "obs_secondary_btn_hover": (512, 144),
    "obs_callout_bar": (960, 144),
    "obs_seal_plaque_btn": (448, 144),
    "obs_seal_plaque_btn_hover": (448, 144),
    "obs_dialog_frame_9slice": (768, 768),
    "obs_memory_capsule_frame": (960, 160),
    "obs_candle_card_rose": (640, 480),
    "obs_candle_card_thorn": (640, 480),
    "obs_chip_frame": (512, 112),
    "obs_row_frame": (960, 192),
    "obs_birth_drawer_frame": (768, 768),
}
GROUPS = {
    "A": ("", SCENES),
    "B": ("wheel/", WHEEL),
    "C": ("moons/", MOONS),
    "D": ("planets/", PLANETS),
    "E": ("zodiac/", ZODIAC),
    "F": ("ui/", UI),
}
EXPECTED = {
    asset_id: (group, f"{folder}{asset_id}.webp", size, "RGB" if asset_id in RGB_SCENES else "RGBA")
    for group, (folder, members) in GROUPS.items()
    for asset_id, size in members.items()
}
H_MIRROR_UI = (
    "obs_mode_crest", "obs_mode_crest_active", "obs_badge_plaque", "obs_input_frame",
    "obs_epigram_frame", "obs_whisper_scroll", "obs_button_plate", "obs_button_plate_hover",
    "obs_divider_ornament", "obs_table_header_bar", "obs_ritual_card_frame",
    "obs_chrome_btn", "obs_chrome_btn_hover", "obs_scrubber_btn", "obs_scrubber_btn_active",
    "obs_panel_tab", "obs_panel_tab_active", "obs_secondary_btn", "obs_secondary_btn_hover",
    "obs_callout_bar", "obs_memory_capsule_frame", "obs_candle_card_rose", "obs_candle_card_thorn",
    "obs_chip_frame", "obs_row_frame",
)
HOLLOW_9SLICE_UI = (
    "obs_panel_9slice", "obs_scrubber_frame", "obs_dialog_frame_9slice", "obs_birth_drawer_frame",
)
HV_MIRROR_UI = HOLLOW_9SLICE_UI + ("obs_tile_frame", "obs_archive_card_frame")
ILLUMINATED_UI = {
    "obs_mode_crest": "obs_mode_crest_active",
    "obs_button_plate": "obs_button_plate_hover",
    "obs_chrome_btn": "obs_chrome_btn_hover",
    "obs_scrubber_btn": "obs_scrubber_btn_active",
    "obs_panel_tab": "obs_panel_tab_active",
    "obs_secondary_btn": "obs_secondary_btn_hover",
    "obs_seal_plaque_btn": "obs_seal_plaque_btn_hover",
}
WRITING_FIELDS = {
    "obs_badge_plaque": (130, 50, 830, 238),
    "obs_mode_crest": (84, 42, 556, 198),
    "obs_whisper_scroll": (128, 42, 832, 182),
    "obs_input_frame": (108, 34, 852, 158),
    "obs_epigram_frame": (118, 38, 842, 172),
    "obs_ritual_card_frame": (64, 64, 896, 468),
    "obs_chrome_btn": (56, 24, 456, 120),
    "obs_scrubber_btn": (38, 18, 282, 94),
    "obs_panel_tab": (42, 22, 406, 106),
    "obs_secondary_btn": (54, 24, 458, 120),
    "obs_callout_bar": (74, 22, 886, 122),
    "obs_seal_plaque_btn": (132, 24, 434, 120),
    "obs_memory_capsule_frame": (86, 26, 874, 134),
    "obs_candle_card_rose": (44, 44, 596, 436),
    "obs_candle_card_thorn": (44, 44, 596, 436),
    "obs_chip_frame": (54, 18, 458, 94),
    "obs_row_frame": (58, 28, 902, 164),
}
OPAQUE_WRITING_FIELDS = {
    "obs_callout_bar", "obs_memory_capsule_frame", "obs_candle_card_rose",
    "obs_candle_card_thorn", "obs_row_frame",
}


def open_art(asset_id):
    return Image.open(ART / EXPECTED[asset_id][1])


def circle(size, radius):
    mask = Image.new("L", size)
    x, y = (side // 2 for side in size)
    ImageDraw.Draw(mask).ellipse((x - radius, y - radius, x + radius, y + radius), fill=255)
    return mask


class ObservatoryArtTests(unittest.TestCase):
    def test_manifest_is_a_one_to_one_catalog_of_all_77_assets(self):
        manifest = json.loads((ART / "manifest.json").read_text(encoding="utf-8"))
        self.assertIn("version", manifest)
        self.assertEqual(manifest["count"], 77)
        self.assertEqual(set(manifest["groups"]), set(GROUPS))

        entries = manifest["assets"]
        self.assertEqual(len(entries), 77)
        self.assertEqual(sum(entry["group"] == "F" for entry in entries), 37)
        ids = {entry["id"] for entry in entries}
        paths = {entry["path"] for entry in entries}
        self.assertEqual(ids, set(EXPECTED))
        self.assertEqual(len(paths), 77)
        self.assertEqual(paths, {path.relative_to(ART).as_posix() for path in ART.rglob("*.webp")})

        for entry in entries:
            with self.subTest(asset=entry["id"]):
                self.assertEqual(
                    (entry["group"], entry["path"], (entry["width"], entry["height"]), entry["mode"]),
                    EXPECTED[entry["id"]],
                )
                self.assertIsInstance(entry["role"], str)
                self.assertTrue(entry["role"].strip())

    def test_webp_format_dimensions_modes_and_transparent_margins(self):
        for asset_id, (_, _, size, mode) in EXPECTED.items():
            with self.subTest(asset=asset_id), open_art(asset_id) as art:
                art.load()
                self.assertEqual((art.format, art.size, art.mode), ("WEBP", size, mode))
                if mode == "RGBA":
                    alpha = art.getchannel("A")
                    self.assertEqual(alpha.getextrema(), (0, 255))
                    left, top, right, bottom = alpha.getbbox()
                    self.assertGreaterEqual(min(left, top, art.width - right, art.height - bottom), 4)

    def assert_symmetry(self, art, flip, max_rgb_rms=0):
        reflected = art.transpose(flip)
        self.assertIsNone(ImageChops.difference(art.getchannel("A"), reflected.getchannel("A")).getbbox())
        mask = art.getchannel("A").point(lambda value: 255 if value > 0 else 0)
        rgb_delta = ImageChops.difference(art.convert("RGB"), reflected.convert("RGB"))
        self.assertTrue(all(value <= max_rgb_rms for value in ImageStat.Stat(rgb_delta, mask=mask).rms), flip.name)

    def test_nine_slice_windows_are_empty(self):
        for asset_id in HOLLOW_9SLICE_UI:
            with self.subTest(asset=asset_id), open_art(asset_id) as art:
                self.assertIsNone(art.getchannel("A").crop((200, 200, 568, 568)).getbbox())

    def test_archive_frame_has_four_continuous_brass_rails(self):
        with open_art("obs_archive_card_frame") as art:
            self.assertIsNone(art.getchannel("A").crop((200, 170, 760, 375)).getbbox())
            pixels = art.load()

            def has_brass_stripe(coordinates):
                warm_bands = 0
                bright_ridge = False
                for point in coordinates:
                    red, green, blue, alpha = pixels[point]
                    if alpha >= 250 and red >= 72 and green >= 35 and red > green > blue:
                        warm_bands += 1
                        if red >= 110:
                            bright_ridge = True
                        if warm_bands >= 2 and bright_ridge:
                            return True
                return False

            for y in range(200, 346):
                with self.subTest(vertical_row=y):
                    self.assertTrue(has_brass_stripe((x, y) for x in range(4, 160)), "left rail")
                    self.assertTrue(has_brass_stripe((x, y) for x in range(800, 956)), "right rail")
            for x in range(200, 760):
                with self.subTest(horizontal_column=x):
                    self.assertTrue(has_brass_stripe((x, y) for y in range(4, 120)), "top rail")
                    self.assertTrue(has_brass_stripe((x, y) for y in range(425, 541)), "bottom rail")

    def test_ui_symmetry_survives_webp_encoding(self):
        for asset_id in H_MIRROR_UI + HV_MIRROR_UI:
            with self.subTest(asset=asset_id), open_art(asset_id) as art:
                self.assert_symmetry(art, Image.Transpose.FLIP_LEFT_RIGHT)
                if asset_id in HV_MIRROR_UI:
                    self.assert_symmetry(art, Image.Transpose.FLIP_TOP_BOTTOM)

    def test_archive_button_keeps_the_wax_seal_to_the_left(self):
        idle_id = "obs_seal_plaque_btn"
        for asset_id in (idle_id, ILLUMINATED_UI[idle_id]):
            with self.subTest(asset=asset_id), open_art(asset_id) as art:
                left_seal = art.crop((14, 14, 128, 130)).convert("L")
                right_field = art.crop((132, 24, 434, 120)).convert("L")
                self.assertGreater(left_seal.getextrema()[1], right_field.getextrema()[1] + 30)
                alpha = art.getchannel("A")
                self.assertIsNotNone(ImageChops.difference(alpha, alpha.transpose(Image.Transpose.FLIP_LEFT_RIGHT)).getbbox())

    def test_writing_fields_are_filled_dark_and_clear_in_all_states(self):
        for idle_id, box in WRITING_FIELDS.items():
            asset_ids = [idle_id]
            if idle_id in ILLUMINATED_UI:
                asset_ids.append(ILLUMINATED_UI[idle_id])
            for asset_id in asset_ids:
                with self.subTest(asset=asset_id, box=box), open_art(asset_id) as art:
                    field = art.crop(box)
                    minimum_alpha = 255 if idle_id in OPAQUE_WRITING_FIELDS else 248
                    self.assertGreaterEqual(field.getchannel("A").getextrema()[0], minimum_alpha)
                    luminance = field.convert("L")
                    self.assertLessEqual(luminance.getextrema()[1], 60)
                    self.assertLessEqual(ImageStat.Stat(luminance).mean[0], 36)
                    self.assertLessEqual(field.getchannel("R").getextrema()[1], 96)

    def test_astrolabe_annuli_are_hollow_and_compass_is_quarter_symmetric(self):
        for asset_id, radius in (("wheel_outer_bezel", 395), ("wheel_cardinal_compass", 378)):
            with self.subTest(asset=asset_id), open_art(asset_id) as art:
                alpha = art.getchannel("A")
                self.assertIsNone(ImageChops.multiply(alpha, circle(art.size, radius)).getbbox())
                if asset_id == "wheel_cardinal_compass":
                    for flip in (Image.Transpose.ROTATE_90, Image.Transpose.FLIP_LEFT_RIGHT,
                                 Image.Transpose.FLIP_TOP_BOTTOM):
                        self.assert_symmetry(art, flip)
                left, top, right, bottom = alpha.getbbox()
                self.assertLessEqual(abs((left + right) / 2 - 512), 2)
                self.assertLessEqual(abs((top + bottom) / 2 - 512), 2)
                self.assertGreaterEqual(min(left, top, 1024 - right, 1024 - bottom), 12)

    def test_sky_dial_has_a_continuous_circular_alpha_boundary(self):
        with open_art("wheel_inner_dial") as art:
            alpha = art.getchannel("A")
            self.assertEqual(alpha.getbbox(), (24, 24, 1000, 1000))
            self.assertIsNone(ImageChops.multiply(ImageChops.invert(alpha), circle(art.size, 486)).getbbox())
            self.assertIsNone(ImageChops.multiply(alpha, ImageChops.invert(circle(art.size, 490))).getbbox())
            self.assert_symmetry(art.getchannel("A").convert("RGBA"), Image.Transpose.ROTATE_90)

    def test_illuminated_states_keep_the_idle_alpha_and_gain_luminance(self):
        for idle_id, lit_id in ILLUMINATED_UI.items():
            with self.subTest(asset=lit_id), open_art(idle_id) as idle, open_art(lit_id) as lit:
                alpha = idle.getchannel("A")
                self.assertIsNone(ImageChops.difference(alpha, lit.getchannel("A")).getbbox())
                mask = alpha.point(lambda value: 255 if value >= 128 else 0)
                idle_luminance = ImageStat.Stat(idle.convert("L"), mask).mean[0]
                lit_luminance = ImageStat.Stat(lit.convert("L"), mask).mean[0]
                self.assertGreater(lit_luminance, idle_luminance + 1)

    def test_lunar_phases_light_the_correct_fraction_and_side(self):
        fractions = (0, 0.25, 0.50, 0.75, 1, 0.75, 0.50, 0.25)
        for index, (asset_id, fraction) in enumerate(zip(MOONS, fractions)):
            with self.subTest(phase=asset_id), open_art(asset_id) as art:
                interior = circle(art.size, 192)
                lit = art.convert("L").point(lambda value: 255 if value >= 105 else 0)
                lit = ImageChops.multiply(lit, interior)
                surface_pixels = interior.histogram()[255]
                self.assertAlmostEqual(lit.histogram()[255] / surface_pixels, fraction, delta=0.07)
                if fraction not in (0, 1):
                    left = lit.crop((0, 0, 256, 512)).histogram()[255]
                    right = lit.crop((256, 0, 512, 512)).histogram()[255]
                    waxing = index < 4
                    self.assertGreater(right if waxing else left, left if waxing else right)

    def test_medallion_groups_share_centering_and_disc_diameter(self):
        standalone = {"wheel_center_rose_hub": 336, "obs_slot_medallion": 448,
                      "obs_wax_seal_btn": 220, "obs_retrograde_badge": 164}
        clusters = [(MOONS, 420), (PLANETS, 336), (ZODIAC, 448)]
        clusters.extend(((asset_id,), diameter) for asset_id, diameter in standalone.items())
        for members, diameter in clusters:
            widths, heights = [], []
            for asset_id in members:
                with self.subTest(asset=asset_id), open_art(asset_id) as art:
                    left, top, right, bottom = art.getchannel("A").getbbox()
                    self.assertLessEqual(abs((left + right) / 2 - art.width / 2), 2)
                    self.assertLessEqual(abs((top + bottom) / 2 - art.height / 2), 2)
                    widths.append(right - left)
                    heights.append(bottom - top)
                    self.assertAlmostEqual(widths[-1], diameter, delta=4)
                    self.assertAlmostEqual(heights[-1], diameter, delta=4)
            self.assertLessEqual(max(widths) - min(widths), 4)
            self.assertLessEqual(max(heights) - min(heights), 4)


if __name__ == "__main__":
    unittest.main()
