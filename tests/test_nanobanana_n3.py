import unittest
from unittest.mock import patch

from py.api import nanobanana_synvow as nano


class NanoBananaN3Tests(unittest.TestCase):
    def test_model_options_and_default(self):
        for node in nano.NODE_CLASS_MAPPINGS.values():
            with self.subTest(node=node.__name__):
                options, config = node.INPUT_TYPES()["required"]["model_type"]
                self.assertIn("全能N3-低价", options)
                self.assertEqual(config["default"], "全能N3-稳定")

    @patch.object(nano, "_upload_image", return_value="mock-url")
    def test_shared_n2_label_routes_by_image_presence(self, upload):
        model, mode, aspect, size, _ = nano._normalize_run_params(
            ["全能N2-超惠"], ["1:1"], ["2K"], ["transparent"], ["放大"]
        )
        self.assertEqual(mode, "生成")
        text = nano._build_payload(model, "test", aspect, size, False, [])
        image = nano._build_payload(model, "test", aspect, size, True, [1], "key")
        self.assertEqual(text["model"], "gemini-3.1-flash-image-preview-ch-t2i")
        self.assertEqual(image["model"], "gemini-3.1-flash-image-preview-ch")
        upload.assert_called_once()

    def test_low_cost_text_request_after_switching_from_upscale(self):
        model, mode, aspect, size, bg = nano._normalize_run_params(
            ["全能N3-低价"], ["auto"], ["8K"], ["transparent"], ["放大"]
        )
        self.assertEqual(mode, "生成")
        payload = nano._build_payload(model, "test", aspect, size, False, [], background=bg, generation_mode=mode)
        self.assertEqual(payload, {
            "model": "nano-banana-3-dj", "prompt": "test", "replyType": "async",
            "imageSize": "2K", "images": [],
        })

    @patch.object(nano, "_upload_image", side_effect=["url1", "url2"])
    def test_low_cost_image_request(self, upload):
        payload = nano._build_payload("nano-banana-3-dj", "test", "16:9", "4K", True, [1, 2], "key")
        self.assertEqual(payload, {
            "model": "nano-banana-3-dj", "prompt": "test", "replyType": "async",
            "aspectRatio": "16:9", "imageSize": "4K", "images": ["url1", "url2"],
        })

    @patch.object(nano, "_upload_image", return_value="url")
    def test_stable_upscale(self, upload):
        payload = nano._build_payload("nano-banana-3-wd", "", "auto", "8K", True, [1], "key", generation_mode="放大")
        self.assertEqual(payload, {
            "model": "nano-banana-3-wd", "generation_type": "upscale",
            "image_urls": ["url"], "resolution": "8K",
        })
