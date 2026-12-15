# -*- coding: utf-8 -*-
"""SynVow GK2.0 图像生成"""
import random as _random
import time

import comfy.utils

from . import synvow_auth
from .media_common import (
    run_media_batch,
    check_interrupted,
    download_image_batch,
    is_changed_by_inputs as _is_changed,
    normalize_prompts as _normalize_prompts,
    poll_edit_task,
    stack_image_tensors,
    submit_edit_async,
    unpack_list_input as _unpack,
    upload_image as _upload_image,
)

from .model_display import combo_models

_MODEL = "grok-image-2.0-wd"
_MODELS = combo_models([_MODEL])
_ASPECT_RATIOS = [
    "1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2",
    "9:19.5", "19.5:9", "9:20", "20:9", "1:2", "2:1", "auto",
]
_RESOLUTIONS = ["2k", "1k"]
_DEFAULT_RATIO = "1:1"
_DEFAULT_RESOLUTION = "2k"
_MAX_IMAGES = 3
_TAG = "GK2.0"
_POLL_TIMEOUT = 1800


def _build_body(prompt, aspect_ratio, resolution, image_urls):
    body = {
        "model": _MODEL,
        "prompt": prompt or "",
        "aspect_ratio": aspect_ratio if aspect_ratio in _ASPECT_RATIOS else _DEFAULT_RATIO,
        "resolution": resolution if resolution in _RESOLUTIONS else _DEFAULT_RESOLUTION,
    }
    urls = [u for u in (image_urls or []) if u][:_MAX_IMAGES]
    if urls:
        body["image_urls"] = urls
    return body


def _collect_images(*tensors):
    imgs = []
    for t in tensors:
        u = _unpack(t)
        if u is not None:
            imgs.append(u)
        if len(imgs) >= _MAX_IMAGES:
            break
    return imgs


def _run_tasks(tasks, aspect_ratio, resolution, api_key):
    total = len(tasks)
    pbar = comfy.utils.ProgressBar(total)
    submitted = []
    for i, (prompt, imgs) in enumerate(tasks):
        check_interrupted()
        try:
            urls = [_upload_image(api_key, t) for t in (imgs or []) if t is not None][:_MAX_IMAGES]
            body = _build_body(prompt, aspect_ratio, resolution, urls)
            task_id, consumption_id = submit_edit_async(api_key, body, _TAG)
            submitted.append((task_id, consumption_id))
            print(f"[{_TAG}] [{i + 1}/{total}] 提交成功 task_id=...{task_id[-8:]}")
        except Exception as e:
            print(f"[{_TAG}] [{i + 1}/{total}] 提交失败: {e}")
            submitted.append(None)
        if i < total - 1:
            time.sleep(1)

    def _poll_one(item):
        if item is None:
            pbar.update(1)
            return None
        task_id, consumption_id = item
        url = poll_edit_task(
            api_key, task_id, _MODEL, _TAG,
            consumption_id=consumption_id, timeout=_POLL_TIMEOUT, fail_soft=True,
        )
        pbar.update(1)
        return url

    return run_media_batch(_poll_one, submitted)


def _list_tensors(images_list):
    if images_list is None:
        return []
    if isinstance(images_list, list):
        return [t for t in images_list if t is not None]
    return [images_list]


class SynVowGkImage20:
    FUNCTION = "generate"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    DESCRIPTION = "SynVow GK2.0 文生图/图生图"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "image1": ("IMAGE",),
                "image2": ("IMAGE",),
                "image3": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def generate(self, model_type=None, aspect_ratio=None, resolution=None, seed=None,
                 prompt=None, image1=None, image2=None, image3=None):
        del model_type, seed
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        prompt = _unpack(prompt)
        imgs = _collect_images(image1, image2, image3)
        api_key = synvow_auth.read_api_key()
        p = str(prompt).strip() if prompt else ""
        image_urls = _run_tasks([(p, imgs)], aspect_ratio, resolution, api_key)
        ok = sum(1 for u in image_urls if u)
        status = f"已完成 model={_MODEL}" if ok else f"[ERROR] 生成失败 model={_MODEL}"
        out = stack_image_tensors(image_urls, tag=_TAG)
        synvow_auth.refresh_balance()
        return (out, status)


class SynVowGkImage20_TBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    OUTPUT_IS_LIST = (True, False)
    DESCRIPTION = "SynVow GK2.0 提示词批量"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "prompts_list": ("STRING", {"forceInput": True}),
                "image1": ("IMAGE",),
                "image2": ("IMAGE",),
                "image3": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, model_type=None, aspect_ratio=None, resolution=None, seed=None,
                      prompts_list=None, image1=None, image2=None, image3=None):
        del model_type, seed
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        imgs = _collect_images(image1, image2, image3)
        api_key = synvow_auth.read_api_key()
        prompts = _normalize_prompts(prompts_list)
        tasks = [(p, imgs) for p in prompts]
        print(f"[{_TAG} TBatch] {len(tasks)} 条 prompt")
        image_urls = _run_tasks(tasks, aspect_ratio, resolution, api_key)
        image_list, download_failed = download_image_batch(image_urls, tag=_TAG)
        ok = sum(1 for u in image_urls if u) - download_failed
        status = f"已完成 {ok}/{len(tasks)} model={_MODEL}" if ok else f"[ERROR] 所有任务失败 total={len(tasks)}"
        synvow_auth.refresh_balance()
        if download_failed:
            status += f" 下载失败 {download_failed} 张"
        return (image_list, status)


class SynVowGkImage20_IBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    OUTPUT_IS_LIST = (True, False)
    DESCRIPTION = "SynVow GK2.0 图像批量"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images_list1": ("IMAGE",),
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "prompts_list": ("STRING", {"forceInput": True}),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, images_list1, model_type=None, aspect_ratio=None, resolution=None,
                      prompt=None, seed=None, prompts_list=None):
        del model_type, seed
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        prompt = _unpack(prompt)
        api_key = synvow_auth.read_api_key()
        images = _list_tensors(images_list1)
        if not images:
            raise ValueError("GK2.0 图像批量：需要接入图像组1")
        prompts = _normalize_prompts(prompts_list, fallback=prompt or "")
        tasks = [(p, [img]) for p in prompts for img in images]
        print(f"[{_TAG} IBatch] {len(prompts)} prompt × {len(images)} 图 = {len(tasks)} 任务")
        image_urls = _run_tasks(tasks, aspect_ratio, resolution, api_key)
        image_list, download_failed = download_image_batch(image_urls, tag=_TAG)
        ok = sum(1 for u in image_urls if u) - download_failed
        status = f"已完成 {ok}/{len(tasks)} model={_MODEL}" if ok else f"[ERROR] 所有任务失败 total={len(tasks)}"
        synvow_auth.refresh_balance()
        if download_failed:
            status += f" 下载失败 {download_failed} 张"
        return (image_list, status)


class SynVowGkImage20_TIBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    OUTPUT_IS_LIST = (True, False)
    DESCRIPTION = "SynVow GK2.0 双批量"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images_list1": ("IMAGE",),
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "prompt_order": (["sequential", "reverse", "random"], {"default": "sequential"}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "prompts_list": ("STRING", {"forceInput": True}),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, images_list1, model_type=None, aspect_ratio=None, resolution=None,
                      prompt_order=None, seed=None, prompts_list=None):
        del model_type, seed
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        prompt_order = _unpack(prompt_order) or "sequential"
        api_key = synvow_auth.read_api_key()
        images = _list_tensors(images_list1)
        if not images:
            raise ValueError("GK2.0 双批量：需要接入图像组1")
        prompts = _normalize_prompts(prompts_list)
        if prompt_order == "reverse":
            prompts = prompts[::-1]
        count = len(prompts)
        assigned = [
            _random.choice(prompts) if prompt_order == "random" else prompts[i % count]
            for i in range(len(images))
        ]
        print(f"[{_TAG} TIBatch] {len(images)} 图, {count} 条 prompt, order={prompt_order}")
        tasks = [(assigned[i], [images[i]]) for i in range(len(images))]
        image_urls = _run_tasks(tasks, aspect_ratio, resolution, api_key)
        image_list, download_failed = download_image_batch(image_urls, tag=_TAG)
        ok = sum(1 for u in image_urls if u) - download_failed
        status = f"已完成 {ok}/{len(images)} model={_MODEL}" if ok else f"[ERROR] 所有任务失败 total={len(images)}"
        synvow_auth.refresh_balance()
        if download_failed:
            status += f" 下载失败 {download_failed} 张"
        return (image_list, status)


NODE_CLASS_MAPPINGS = {
    "SynVowGkImage20": SynVowGkImage20,
    "SynVowGkImage20_TBatch": SynVowGkImage20_TBatch,
    "SynVowGkImage20_IBatch": SynVowGkImage20_IBatch,
    "SynVowGkImage20_TIBatch": SynVowGkImage20_TIBatch,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowGkImage20": "SynVow GK2.0",
    "SynVowGkImage20_TBatch": "SynVow GK2.0 (T_batch)",
    "SynVowGkImage20_IBatch": "SynVow GK2.0 (I_batch)",
    "SynVowGkImage20_TIBatch": "SynVow GK2.0 (T_I_batch)",
}
