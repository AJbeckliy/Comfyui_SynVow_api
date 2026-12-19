import io
import json
import unittest
from unittest.mock import Mock, patch

from PIL import Image

from py.api import gpt_image_2_alpha_synvow as alpha
from py.api import gpt_image_2_synvow as gpt
from py.api import mai_image_synvow as mai
from py.api import nanobanana_synvow as nano
from py.api import media_common as media
from py.api import seedance2_synvow as seedance


def response(payload, status=200):
    result = Mock(status_code=status, text=json.dumps(payload))
    result.json.return_value = payload
    return result


class TaskResultTests(unittest.TestCase):
    def test_submission_shapes(self):
        for data in [
            "task_a", {"taskId": "task_a"}, {"taskID": "task_a"},
            {"sourceData": [{"task_id": "task_a"}]},
            {"sourceData": {"data": [{"task_id": "task_a"}]}},
            {"output": {"task_ids": ["task_a"]}}, {"id": "task_a"},
            [{"task_id": "task_a"}],
        ]:
            with self.subTest(data=data):
                self.assertEqual(media.submission_ids({"data": data}), ("task_a", ""))
        self.assertEqual(media.parse_task_id({"data": {"id": 999}}), "")
        self.assertEqual(media.submission_ids({"data": [{"taskId": "task_a", "consumption_id": 7}]}), ("task_a", "7"))

    def test_match_only_requested_task(self):
        wrong = {"task_id": "task_b", "status": "SUCCESS", "url": "https://test/b"}
        right = {"taskID": "task_a", "status": "SUCCESS", "url": "https://test/a"}
        for body in [[wrong, right], {"tasks": [wrong, right]}, {"results": [right, wrong]},
                     {"sourceData": {"data": [wrong, right]}}]:
            with self.subTest(body=body):
                self.assertIs(media.select_task_payload({"data": body}, "task_a"), right)
                self.assertIsNone(media.select_task_payload({"data": body}, "task_c"))
        self.assertIsNone(media.select_task_payload({"data": [{"status": "done"}] * 2}, "task_a"))

    def test_keep_image_arrays_but_never_mix_nested_tasks(self):
        images = [{"url": "https://test/1"}, {"url": "https://test/2"}]
        envelope = {"task_id": "task_a", "status": "SUCCESS", "data": images}
        self.assertIs(media.select_task_payload(envelope, "task_a"), envelope)
        wrong = {"task_id": "task_b", "url": "https://test/wrong"}
        self.assertIsNone(media.select_task_payload({"status": "done", "data": {"results": [wrong]}}, "task_a"))
        record = {"task_id": "video_123", "id": "task_a", "status": "done"}
        self.assertIs(media.select_task_payload(record, "task_a"), record)
        self.assertIs(media.select_task_payload(record, "video_123"), record)

    def test_poll_discards_mismatch_then_accepts_matching_nested_status(self):
        wrong = response({"data": {"task_id": "task_b", "status": "done", "url": "https://test/b"}})
        right = response({"data": {"task_id": "task_a", "output": {"task_status": "complete", "url": "https://test/a"}}})
        with patch.object(media.requests, "post", side_effect=[wrong, right]) as post:
            url = media.poll_edit_task("mock", "task_a", "model", "test", interval=0)
        self.assertEqual(url, "https://test/a")
        self.assertEqual(post.call_count, 2)

    def test_terminal_failures_override_urls(self):
        for status in ["cancelled", "canceled", "expired", "fail", "HTTP status: 503", "error: rejected", -1]:
            item = {"task": {"taskStatus": status}, "url": "https://test/wrong"}
            with self.subTest(status=status), patch.object(media.requests, "post", side_effect=[response({"data": item})]):
                with self.assertRaises(RuntimeError):
                    media.poll_edit_task("mock", "task_a", "model", "test", interval=0)

    def test_transport_errors_are_bounded(self):
        with patch.object(media.requests, "post", side_effect=media.requests.Timeout()) as post:
            with self.assertRaisesRegex(RuntimeError, "连续轮询失败"):
                media.poll_edit_task("mock", "task_a", "model", "test", interval=0)
            self.assertEqual(post.call_count, 3)

    def test_multiple_results_preserve_order_and_skip_grid(self):
        result = {"results": [
            {"image_urls": ["https://test/1"], "grid_image_url": "https://test/grid"},
            {"image_urls": ["https://test/2", "https://test/1"]},
            {"grid_image_url": "https://test/3"},
        ]}
        self.assertEqual(media.extract_result_urls(result), ["https://test/1", "https://test/2", "https://test/3"])

    @patch.object(media.synvow_auth, "read_api_key", return_value="mock")
    @patch.object(media.synvow_auth, "refresh_balance")
    def test_multi_image_batch_from_submit_to_pixels(self, refresh, read_key):
        def download(url, **kwargs):
            pixels = io.BytesIO()
            Image.new("RGB", (2, 2), {"https://test/1": "red", "https://test/2": "blue"}[url]).save(pixels, "PNG")
            return Mock(content=pixels.getvalue())

        other = {"task_id": "task_b", "status": "done", "url": "https://test/other"}
        matched = {"taskId": "task_a", "taskStatus": "completed", "results": [
            {"image_urls": ["https://test/1"]}, {"image_urls": ["https://test/2"]},
        ]}
        for node in (nano.SynVowNanoBanana_TBatch, gpt.SynVowGptImage2_TBatch, mai.SynVowMaiImage_TBatch):
            replies = [response({"data": "task_a"}), response({"data": other}),
                       response({"data": {"tasks": [other, matched]}})]
            with (
                self.subTest(node=node.__name__),
                patch.object(media.requests, "post", side_effect=replies) as post,
                patch.object(media.requests, "get", side_effect=download) as get,
                patch(node.__module__ + ".run_media_batch", side_effect=lambda worker, items: list(map(worker, items))),
                patch.object(media.time, "sleep"),
            ):
                images, status = node().process_batch(prompts_list=["demo"])
                self.assertEqual(post.call_count, 3)
                self.assertEqual(post.call_args.kwargs["json"]["task_id"], "task_a")
                self.assertEqual(get.call_count, 2)
                self.assertEqual([img[0, 0, 0].tolist() for img in images], [[1, 0, 0], [0, 0, 1]])
                self.assertIn("任务 1/1", status)
                self.assertIn("下载成功 2 张", status)

    def test_images_counted_separately_from_tasks(self):
        status = media.image_batch_status(["first", "second", None], 2, 1)
        self.assertIn("任务 1/2", status)
        self.assertIn("生成 2 张", status)
        self.assertIn("下载成功 1 张", status)
        self.assertIn("下载失败 1 张", status)

    @patch.object(alpha, "_sleep_interruptible")
    def test_alpha_retries_only_explicit_rate_limit(self, sleep):
        with patch.object(alpha.requests, "post", side_effect=[response({}, 429), response({"data": "task_a"})]) as post:
            self.assertEqual(alpha._submit_alpha_task_with_retry({}, {}, "mock")[0], "task_a")
            self.assertEqual(post.call_count, 2)
        for error in (alpha.requests.ReadTimeout("read timeout=120"), response({}, 504), response({}, 500)):
            with patch.object(alpha.requests, "post", side_effect=[error]) as post:
                with self.assertRaises((RuntimeError, alpha.requests.ReadTimeout)):
                    alpha._submit_alpha_task_with_retry({}, {}, "mock")
                post.assert_called_once()

    @patch.object(alpha, "_sleep_interruptible")
    def test_alpha_preserves_layer_slot_when_poll_returns_many(self, sleep):
        data = [{"task_id": "task_b", "status": 1, "url": "https://test/b"},
                {"task_id": "task_a", "status": 1, "image_urls": ["https://test/a", "https://test/a2"]}]
        with patch.object(alpha.requests, "post", side_effect=[response({"data": data})]):
            self.assertEqual(alpha._poll_alpha_task("task_a", "", "mock", "model"), "https://test/a")

    def test_video_retains_remote_url_on_failed_download(self):
        with patch.object(seedance.synvow_auth, "read_api_key", return_value="mock"), patch.object(
            seedance.synvow_auth, "refresh_balance"
        ), patch.object(media, "submit_edit_async", return_value=("task_a", "bill")), patch.object(
            media, "poll_edit_task", return_value="https://test/video"
        ), patch.object(media, "download_video", return_value=""):
            path, url, info = seedance.SynVowSeedance().generate_video("demo", "seedance-2.0", "1:1", "5", "720p", with_audio=True)
        self.assertEqual(path, "")
        self.assertEqual(url, "https://test/video")
        self.assertEqual(json.loads(info)["status"], "DOWNLOAD_FAILED")
        self.assertEqual(media.video_download_status("video.mp4"), {"status": "SUCCESS"})
