import unittest
from unittest.mock import patch

from py.api import doubao_audio_synvow as doubao
from py.api import gpt_image_2_alpha_synvow as alpha
from py.api import seedance2_synvow as sd
from py.api import suno6_synvow as suno
from py.api.gpt_image2_product_studio import SynVowGptImage2ProductStudio
from py.api.jimeng_synvow import SynVowJimeng
from py.api.nanobanana_synvow import SynVowNanoBanana_TIBatch


def pending(node, **values):
    # ComfyUI supplies an unresolved link as (None,) for INPUT_IS_LIST nodes.
    batch = getattr(node, "INPUT_IS_LIST", False)
    inputs = {
        key: (None,) if batch else None
        for group in node.INPUT_TYPES().values()
        for key, spec in group.items()
        if len(spec) > 1 and spec[1].get("lazy")
    }
    inputs.update({k: [v] if batch else v for k, v in values.items()})
    return set(node.check_lazy_status(**inputs))


class ConditionalInputs(unittest.TestCase):
    def test_nano_batch_mode_is_resolved_before_prompt_links(self):
        node = SynVowNanoBanana_TIBatch()
        stable = {"model_type": "全能N3-稳定"}
        self.assertEqual(pending(node, **stable), {"generation_mode"})
        self.assertEqual(pending(node, **stable, generation_mode="放大"), set())
        normal = {"prompt_order", "prompts_list", "aspect_ratio"}
        self.assertEqual(pending(node, **stable, generation_mode="生成"), normal | {"background"})
        self.assertEqual(pending(node, model_type="全能N3-低价"), normal)

    def test_audio_limits_and_mode(self):
        node = doubao.SynVowDoubaoAudio()
        model = "seed-audio-1.5"
        self.assertEqual(pending(node, model=model), {"audio_mode"})
        self.assertEqual(pending(node, model=model, audio_mode="音频分轨"), {"audio_path_1", "prompt"})
        self.assertEqual(pending(node, model=model, audio_mode="视频翻配"), {"video_path", "target_language"})
        self.assertIn("audio_path_6", pending(node, model=model, audio_mode="多模态参考"))
        legacy = pending(node, model="豆包语音1.0")
        self.assertIn("audio_path_3", legacy)
        self.assertFalse(legacy & {"audio_path_4", "audio_mode", "video_path"})

    def test_disabled_slots_cannot_replace_empty_visible_audio(self):
        with patch.object(doubao.synvow_auth, "read_api_key", return_value="test"), \
             patch.object(doubao.synvow_auth, "refresh_balance"), \
             patch.object(doubao, "upload_media_file") as upload, \
             patch.object(doubao, "submit_edit_async") as submit:
            for model, slot in [("seed-audio-1.5", 2), ("豆包语音1.0", 5)]:
                with self.assertRaises(ValueError):
                    doubao.SynVowDoubaoAudio().generate_audio(
                        model, "音频分轨", "", "wav", "24000", 0, 0, 0,
                        **{f"audio_path_{slot}": "hidden.wav"})
            upload.assert_not_called()
            submit.assert_not_called()

    def test_seedance_rules(self):
        models, options = sd.SynVowSeedance.INPUT_TYPES()["required"]["model"]
        self.assertEqual(models[:2], ["sd2.6-特惠版", "sd2.6-flash-特惠版"])
        self.assertEqual(options["default"], models[0])
        for label, model, allowed in [(models[0], "sd2.6-ch", ["720p", "1080p", "4k"]),
                                      (models[1], "sd2.6-flash-ch", ["720p", "1080p"])]:
            self.assertEqual(options["sv_rules"][label]["resolutions"], allowed)
            for res in sd._RESOLUTIONS:
                body = sd._build_body(sd._model(label), "x", "adaptive", 30, res, ["i"], "v", "a", True)
                self.assertEqual(body, {"model": model, "prompt": "x", "duration": 30, "ratio": "16:9",
                                        "resolution": res if res in allowed else "720p",
                                        "image_urls": ["i"], "video_urls": ["v"], "audio_urls": ["a"]})
        old = sd._build_body(sd._model("seedance-2.5"), "x", "adaptive", 5, "480p", [], "", "", True)
        self.assertEqual(old["model"], "doubao-seedance-2.5")
        self.assertTrue(old["generate_audio"])
        self.assertEqual(old["size"], "adaptive")

    def test_seedance_model_limits_and_audio(self):
        node = sd.SynVowSeedance()
        self.assertEqual(len(sd._MODELS), 9)
        for label in sd._MODELS:
            model = sd._model(label)
            v2 = "2.0" in model
            discount = model.startswith("sd")
            body = sd._build_body(model, "p", "9:16", 30, "4k", list(range(21)), "v", "a", False)
            self.assertEqual(body["duration"], 15 if v2 else 30)
            limit = 9 if v2 or model == "sd2.6-flash-ch" else 21
            self.assertEqual(body["image_urls"], list(range(limit)))
            self.assertEqual(body["resolution"], "720p" if "flash" in model or model.endswith(("mini", "fast")) else "4k")
            self.assertEqual(body["ratio" if discount else "aspect_ratio" if v2 else "size"], "9:16")
            plural = discount or not v2
            self.assertEqual(body["video_urls" if plural else "video_url"], ["v"] if plural else "v")
            self.assertEqual(body["audio_urls" if plural else "audio_url"], ["a"] if plural else "a")
            self.assertEqual("with_audio" in body, v2 and not discount)
            self.assertEqual("generate_audio" in body, not v2 and not discount)
            active = node.check_lazy_status(label, image_9=None, image_10=None, image_21=None)
            self.assertIn("image_9", active)
            self.assertEqual("image_10" in active, limit == 21)
            self.assertEqual("image_21" in active, limit == 21)
            self.assertEqual("with_audio" in active, not discount)

    def test_suno_versions(self):
        for version in ("v6.1", "v6"):
            for kind, suffix in [("生成音乐", ""), ("翻唱", "-fc"), ("延长", "-yc")]:
                body, _ = suno._build_body(kind, "灵感", version, False, "自动", "song", "", "", "",
                                           0, 0, 0, 1, 1, "audio")
                self.assertEqual(body["model"], "suno" + version[1:] + suffix)
                self.assertEqual(body["version"], version)

    def test_suno_ignores_inactive_controls(self):
        node = suno.SynVowSuno6()
        self.assertEqual(pending(node, task_kind="生成音乐", mode="灵感", instrumental=True), set())
        self.assertEqual(pending(node, task_kind="延长", mode="灵感"),
                         {"audio_path", "continue_at", "vocal_gender"})
        body, instrumental = suno._build_body(
            "延长", "灵感", "v6", True, "男", "test", "stale", "stale", "stale", 60, 0, 0, 0, 1, "mock")
        self.assertFalse(instrumental)
        self.assertNotIn("stale", str(body))
        self.assertNotIn("duration_s", body)

    def test_product_inputs_follow_mode(self):
        node = SynVowGptImage2ProductStudio()
        for mode, expected in [("产品精修", {"reference_image"}), ("移除物品", {"mask"}),
                               ("增加光效", {"mask", "reference_image"})]:
            active = pending(node, mode=mode, model_type="gpt-image-2.6-wd")
            self.assertEqual(active & {"mask", "reference_image"}, expected)
            self.assertNotIn("transparent", active)
        body = {}
        alpha._apply_background_mode(body, "gpt-image-2.6-wd", True)
        self.assertEqual(body, {})

    def test_jimeng_transparent_forces_png(self):
        node = SynVowJimeng()
        model = "即梦5.5-稳定"
        self.assertEqual(pending(node, model_type=model), {"background"})
        self.assertEqual(pending(node, model_type=model, background="transparent"), set())
        self.assertEqual(pending(node, model_type=model, background="auto"), {"output_format"})
        self.assertEqual(pending(node, model_type="即梦5.0-flash-企业"), {"output_format"})
