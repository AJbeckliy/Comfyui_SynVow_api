import io
import threading
import unittest
from unittest.mock import Mock, patch

from PIL import Image

from py.api import media_common as media
from py.api import nanobanana_synvow as nano


class MediaTests(unittest.TestCase):
    def test_preserve_alpha_only_when_requested(self):
        buf = io.BytesIO()
        Image.new("RGBA", (2, 3), (127, 88, 12, 0)).save(buf, format="PNG")
        with patch.object(media.requests, "get", return_value=Mock(content=buf.getvalue())):
            rgba = media.stack_image_tensors(["test"], preserve_alpha=True)
            rgb = media.stack_image_tensors(["test"])
        self.assertEqual(tuple(rgba.shape), (1, 3, 2, 4))
        self.assertEqual(rgba[..., 3].sum().item(), 0)
        self.assertEqual(rgb.shape[-1], 3)

    @patch.object(media, "download_image_tensor", return_value=None)
    def test_download_failure_is_not_success(self, download):
        with self.assertRaisesRegex(RuntimeError, "下载失败"):
            media.stack_image_tensors(["test"])
        with patch.object(nano.synvow_auth, "read_api_key", return_value="mock"), patch.object(
            nano, "_run_tasks", return_value=["url", None]
        ), patch.object(nano.synvow_auth, "refresh_balance"):
            images, status = nano.SynVowNanoBanana_TBatch().process_batch(prompts_list=["a", "b"])
        self.assertEqual(len(images), 2)
        self.assertIn("下载失败 1 张", status)
        self.assertNotIn("已完成", status)

    def test_permanent_errors_stop_polling(self):
        for code in [400, 401, 403, 404, 422]:
            with self.subTest(code=code), patch.object(media.requests, "post", return_value=Mock(status_code=code)) as post:
                with self.assertRaisesRegex(RuntimeError, str(code)):
                    media.poll_edit_task("mock", "id", "model", "test", timeout=1, interval=0)
                post.assert_called_once()

    @patch.object(media.time, "sleep")
    def test_rate_limit_retries_and_returns_result(self, sleep):
        success = Mock(status_code=200)
        success.json.return_value = {"data": {"status": "done", "url": "https://example.invalid/output"}}
        with patch.object(media.requests, "post", side_effect=[Mock(status_code=429), success]):
            self.assertEqual(media.poll_edit_task("mock", "id", "model", "test"), "https://example.invalid/output")
        self.assertEqual(sleep.call_args.args[0], 10)

    def test_interrupt_before_next_submission(self):
        def submit(*args):
            media.mm.interrupt_current_processing(True)
            return "task", ""

        self.addCleanup(media.mm.interrupt_current_processing, False)
        with patch.object(nano, "submit_edit_async", side_effect=submit) as send, patch.object(media.time, "sleep"):
            with self.assertRaises(media.mm.InterruptProcessingException):
                nano._run_tasks([("a", []), ("b", [])], "nano-banana-3-dj", "auto", "2K", False, "mock")
            send.assert_called_once()

    def test_cancel_propagates_to_other_workers_but_not_next_batch(self):
        ready = threading.Barrier(2, timeout=3)
        stopped = threading.Event()
        self.addCleanup(media.mm.interrupt_current_processing, False)

        def worker(index):
            ready.wait()
            if index == 0:
                media.mm.interrupt_current_processing(True)
                try:
                    media.check_interrupted()
                finally:
                    stopped.set()
            else:
                self.assertTrue(stopped.wait(3))
                with self.assertRaises(media.mm.InterruptProcessingException):
                    media.check_interrupted()
                observed.append(index)

        observed = []
        with self.assertRaises(media.mm.InterruptProcessingException):
            media.run_media_batch(worker, [0, 1])
        self.assertEqual(observed, [1])
        self.assertEqual(media.run_media_batch(str, [2]), ["2"])
