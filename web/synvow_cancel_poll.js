/**
 * SynVow 节点执行中在节点上显示取消轮询按钮
 * 点击后调用 /interrupt 中断 ComfyUI 队列，后台 API 继续运行
 */
import { app } from "../../../scripts/app.js";

const SYNVOW_NODE_TYPES = new Set([
    "SynVowSeedance",
    "SynVowSeedance25",
    "SynVowWanVideo",
    "SynVowGrokVideo",
    "SynVowVeo31",
    "SynVowOmniFlash",
    "SynVowMuseVideo",
    "SynVowMiniMaxTextToVideo",
    "SynVowMiniMaxFirstLastFrame",
    "SynVowMiniMaxReferenceToVideo",
    "SynVowSuno6",
    "SynVowDoubaoAudio",
    "PresetGallery",
    "SynVowGptImage2",
    "SynVowGptImage2_TBatch",
    "SynVowGptImage2_IBatch",
    "SynVowGptImage2_TIBatch",
    "SynVowGptImage2ProductStudio",
    "SynVowGptImage2Alpha_TBatch",
    "SynVowMaiImage",
    "SynVowMaiImage_TBatch",
    "SynVowMaiImage_IBatch",
    "SynVowMaiImage_TIBatch",
    "SynVowNanoBanana",
    "SynVowNanoBanana_TBatch",
    "SynVowNanoBanana_IBatch",
    "SynVowNanoBanana_TIBatch",
    "SynVowJimeng",
    "SynVowJimeng_TBatch",
    "SynVowJimeng_IBatch",
    "SynVowJimeng_TIBatch",
    "SynVowGkImage",
    "SynVowGkImage_TBatch",
    "SynVowGkImage_IBatch",
    "SynVowGkImage_TIBatch",
    "SynVowGkImage20",
    "SynVowGkImage20_TBatch",
    "SynVowGkImage20_IBatch",
    "SynVowGkImage20_TIBatch",
    "SynVowMidjourneyText",
    "SynVowMidjourneyBlend",
    "SynVowMidjourneyEdit",
    "SynVowDyHome",
]);

function addCancelWidget(node) {
    if (node.widgets?.find(w => w.name === "取消轮询")) return;
    const btn = node.addWidget("button", "取消轮询", null, () => {
        btn.value = "已发送中断信号";
        fetch("/interrupt", { method: "POST" }).catch(e => {
            console.error("[SynVow] interrupt failed:", e);
        });
        setTimeout(() => { btn.value = "取消轮询"; }, 3000);
    });
    btn.serialize = false;
}

const SEEDANCE_RATIOS = ["adaptive", "16:9", "9:16", "4:3", "3:4", "1:1", "21:9"];
const SEEDANCE_DJ_RATIOS = SEEDANCE_RATIOS.slice(1);
const SEEDANCE_RES_4K = ["480p", "720p", "1080p", "4k"];
const SEEDANCE_RES_720 = SEEDANCE_RES_4K.slice(0, 2);
const GPT_IMAGE_RESOLUTIONS = ["1K", "2K", "4K"];
const GPT_Q6 = ["auto", "low", "medium", "high", "xhigh", "max"];
const GPT_Q4 = GPT_Q6.slice(0, 4);
const GPT_ASPECTS = [
    "auto", "1:1", "16:9", "9:16", "4:3", "3:4", "5:4", "4:5",
    "3:2", "2:3", "3:1", "1:3", "2:1", "1:2", "21:9", "9:21",
];
const GPT_WD_ASPECTS = [
    "auto", "1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "21:9",
];
const N2_ULTRA = ["1:4", "4:1", "1:8", "8:1"];
const N2_ASPECTS = [
    "auto", "1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "5:4", "4:5", "21:9", ...N2_ULTRA,
];
const NPRO_ASPECTS = [
    "auto", "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9",
];
const N_SIZES = ["1K", "2K", "4K"];
const N3_SIZES = [...N_SIZES, "8K"];
const WAN_WD_RES = ["480P", "720P", "1080P"];
const WAN_CH_RES = ["480p", "720p", "1080p", "4k"];
const DOUBAO_RATES_WAV = ["8000", "16000", "24000", "32000", "40000", "44100", "48000"];
const DOUBAO_RATES_MP3 = ["8000", "16000", "24000", "32000", "44100", "48000"];

function durationOpts(lo, hi) {
    return Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
}

function widget(node, name) {
    return node.widgets?.find(w => w.name === name);
}

function inputSlot(node, name) {
    return node.inputs?.find(slot => slot.name === name || slot.widget?.name === name);
}

// 运行时才有值的连线不能用节点上一次保存的控件值推断。
function controlValue(node, name) {
    const slot = inputSlot(node, name);
    if (slot?.link == null) return widget(node, name)?.value ?? "";
    const source = node.getInputNode?.(node.inputs.indexOf(slot));
    return source?.type === "PrimitiveNode" ? source.widgets?.[0]?.value ?? null : null;
}

function setCombo(node, name, opts, prefer) {
    const w = widget(node, name);
    if (!w || inputSlot(node, name)?.link != null) return;
    if (w.options) w.options.values = opts;
    if (!opts.includes(w.value)) w.value = opts.includes(prefer) ? prefer : opts[0];
}

function setFieldHidden(node, name, hidden) {
    const w = widget(node, name);
    const slot = inputSlot(node, name);
    // 已连接的端口保留布局位置，纯输入端口没有对应的控件。
    if (w) w.hidden = hidden && slot?.link == null;
    if (!slot) return;
    const suffix = "（停用）";
    const label = slot.label || slot.localized_name || slot.name;
    if (hidden && !label.endsWith(suffix)) slot.label = label + suffix;
    if (!hidden && label.endsWith(suffix)) slot.label = label.slice(0, -suffix.length);
}

function bindByWidgets(node, names, apply) {
    const ws = names.map(n => widget(node, n));
    if (!ws[0]) return;
    const run = () => {
        apply();
        const computed = node.computeSize?.();
        if (computed && node.size) {
            node.setSize?.([Math.max(node.size[0], computed[0]), computed[1]]);
        }
        node.arrange?.();
        node.setDirtyCanvas?.(true, true);
    };
    node._svRefreshInputs = run;
    for (const w of ws) {
        if (!w || (w.callback && w.callback === w._svInputCallback)) continue;
        const prev = w.callback;
        w.callback = function () {
            const r = prev?.apply(this, arguments);
            node._svRefreshInputs();
            return r;
        };
        w._svInputCallback = w.callback;
    }
    run();
}

function bindByModel(node, modelName, apply) {
    bindByWidgets(node, [modelName], () => {
        apply(controlValue(node, modelName));
    });
}

function bindWidgetOptions(node) {
    const t = String(node.type || "");
    if (t === "SynVowSeedance25") {
        bindByModel(node, "model", v => {
            const dj = v === "sd2.5-dj" || v === "sd2.5-特惠版";
            const flash = v === "seedance-2-5-flash";
            setCombo(node, "resolution", flash ? SEEDANCE_RES_720 : SEEDANCE_RES_4K, "720p");
            setCombo(node, "ratio", dj ? SEEDANCE_DJ_RATIOS : SEEDANCE_RATIOS, dj ? "16:9" : "adaptive");
            setFieldHidden(node, "generate_audio", dj);
        });
        return;
    }
    if (t === "SynVowSeedance") {
        bindByModel(node, "model", v => {
            const dj = v === "sd2.0-dj" || v === "sd2.0-特惠版";
            const res4k = v === null || v === "seedance-2.0" || dj;
            setCombo(node, "resolution", res4k ? SEEDANCE_RES_4K : SEEDANCE_RES_720, "720p");
            setCombo(node, "ratio", dj ? SEEDANCE_DJ_RATIOS : SEEDANCE_RATIOS, dj ? "16:9" : "adaptive");
            setFieldHidden(node, "with_audio", dj);
        });
        return;
    }
    if (t.startsWith("SynVowJimeng")) {
        bindByWidgets(node, ["model_type", "background"], () => {
            const v = controlValue(node, "model_type");
            const is55 = v === "seedream-5-5" || v?.includes("即梦5.5");
            const transparent = controlValue(node, "background") === "transparent";
            setFieldHidden(node, "background", v !== null && !is55);
            const fixedPng = !!is55 && transparent;
            setFieldHidden(node, "output_format", fixedPng && inputSlot(node, "output_format")?.link != null);
            setCombo(node, "output_format", fixedPng ? ["png"] : ["png", "jpeg"], "png");
        });
        return;
    }
    if (t.startsWith("SynVowGptImage2") || t === "PresetGallery") {
        const product = t === "SynVowGptImage2ProductStudio";
        bindByWidgets(node, product ? ["model_type", "mode"] : ["model_type"], () => {
            const v = controlValue(node, "model_type");
            if (product) {
                const mode = controlValue(node, "mode");
                setFieldHidden(node, "reference_image", mode === "移除物品");
                setFieldHidden(node, "mask", mode !== null && !["移除物品", "增加光效"].includes(mode));
            }
            if (v === null) {
                setCombo(node, "resolution", GPT_IMAGE_RESOLUTIONS, "1K");
                setCombo(node, "quality", GPT_Q6, "auto");
                setCombo(node, "aspect_ratio", GPT_ASPECTS, "1:1");
                for (const name of ["gpt_style", "quality", "transparent", "resolution"]) setFieldHidden(node, name, false);
                return;
            }
            const lock1k = v.includes("1k-");
            const wd = v === "gpt-image-2.5-wd" || v.includes("PT2.5-稳定");
            const pt26 = v === "gpt-image-2.6-wd" || v.includes("PT2.6-稳定");
            const pt26qy = v.includes("gpt-image-2.6-1k-qy") || v.includes("PT2.6-1k-企业");
            const pt26dj = v.includes("gpt-image-2.6-1k-dj") || v.includes("PT2.6-1k-低价");
            const pt26ch = v.includes("gpt-image-2.6-ch") || v.includes("PT2.6-超惠");
            const pt25 = v.includes("gpt-image-2.5") || v.includes("PT2.5");
            const is1k2609 = v.includes("1k-2609");
            const g2stable = v === "gpt-image-2-稳定" || v.includes("全能G2-稳定");
            const showStyle = pt26 || pt26qy || pt26ch || (pt25 && !is1k2609);
            const showQuality = !g2stable && !is1k2609 && !wd && !pt26dj;
            const aW = widget(node, "aspect_ratio");
            setCombo(node, "resolution", lock1k ? ["1K"] : GPT_IMAGE_RESOLUTIONS, "1K");
            setCombo(node, "quality", (pt25 || pt26 || pt26qy || pt26ch) && showQuality ? GPT_Q6 : GPT_Q4, pt26 ? "medium" : "auto");
            setCombo(node, "aspect_ratio", wd || pt26 ? GPT_WD_ASPECTS : GPT_ASPECTS, aW?.value === "auto" ? "auto" : "1:1");
            setFieldHidden(node, "gpt_style", !showStyle);
            setFieldHidden(node, "quality", !showQuality);
            setFieldHidden(node, "transparent", !(showStyle && !wd && !pt26 && !pt26qy && !pt26ch));
            setFieldHidden(node, "resolution", lock1k);
        });
        return;
    }
    if (t.startsWith("SynVowNanoBanana")) {
        bindByWidgets(node, ["model_type", "generation_mode"], () => {
            const v = controlValue(node, "model_type");
            const n3 = v === "全能N3-稳定" || v === "nano-banana-3-wd";
            const mode = widget(node, "generation_mode");
            if (v !== null && !n3 && mode && inputSlot(node, "generation_mode")?.link == null) mode.value = "生成";
            const upscale = n3 && controlValue(node, "generation_mode") === "放大";
            const ch = v?.includes("全能N2-超惠") || v === "gemini-3.1-flash-image-preview-ch";
            const pro = !ch && /pro/i.test(v);
            const opts = ch ? N2_ASPECTS.filter(r => !N2_ULTRA.includes(r)) : pro ? NPRO_ASPECTS : N2_ASPECTS;
            setCombo(node, "aspect_ratio", opts, "1:1");
            setCombo(node, "image_size", n3 || v === null ? N3_SIZES : N_SIZES, "2K");
            setFieldHidden(node, "generation_mode", v !== null && !n3);
            setFieldHidden(node, "background", v !== null && (!n3 || upscale));
            setFieldHidden(node, "aspect_ratio", upscale);
            for (const name of ["prompt", "prompts_list", "prompt_order"]) setFieldHidden(node, name, upscale);
        });
        return;
    }
    if (t === "SynVowWanVideo") {
        bindByModel(node, "model", v => {
            if (v === null) {
                setCombo(node, "resolution", [...WAN_CH_RES, ...WAN_WD_RES], "720p");
                setCombo(node, "duration", durationOpts(2, 45), "5");
                setFieldHidden(node, "audio", false);
                return;
            }
            const ch = v.includes("happywan");
            const prime = v.includes("Prime");
            setCombo(node, "resolution", ch ? WAN_CH_RES : WAN_WD_RES, ch ? "720p" : "720P");
            setCombo(node, "duration", durationOpts(prime ? 4 : 2, ch ? 45 : 30), "5");
            setFieldHidden(node, "audio", ch);
        });
        return;
    }
    if (t === "SynVowDoubaoAudio") {
        bindByWidgets(node, ["model", "audio_mode", "format"], () => {
            const model = controlValue(node, "model");
            const seed15 = model === "seed-audio-1-5" || model?.includes("seed-audio-1.5");
            const mode = controlValue(node, "audio_mode");
            const fmt = controlValue(node, "format");
            const unknown = model === null || (seed15 && mode === null);
            const ref = mode === "多模态参考";
            const separate = mode === "音频分轨";
            const dubbing = mode === "视频翻配";
            const showVoice = unknown || !seed15 || mode === "文生音频" || ref;
            const showTextFields = unknown || !seed15 || !dubbing;
            const audioCap = unknown ? 6 : !seed15 ? 3 : ref ? 6 : separate ? 1 : 0;
            setFieldHidden(node, "audio_mode", !unknown && !seed15);
            setFieldHidden(node, "target_language", !unknown && !(seed15 && dubbing));
            setFieldHidden(node, "sample_rate", !showVoice);
            setFieldHidden(node, "speech_rate", !showVoice);
            setFieldHidden(node, "loudness_rate", !showVoice);
            setFieldHidden(node, "pitch_rate", !showVoice);
            setFieldHidden(node, "prompt", !showTextFields);
            setFieldHidden(node, "video_path", !unknown && !(seed15 && (ref || dubbing)));
            for (let i = 1; i <= 6; i++) setFieldHidden(node, `audio_path_${i}`, i > audioCap);
            setCombo(node, "sample_rate",
                fmt === "mp3" || seed15 ? DOUBAO_RATES_MP3 : DOUBAO_RATES_WAV,
                seed15 ? "44100" : "24000",
            );
        });
        return;
    }
    if (t === "SynVowSuno6") {
        bindByWidgets(node, ["task_kind", "mode", "instrumental"], () => {
            const kind = controlValue(node, "task_kind");
            const custom = controlValue(node, "mode") !== "灵感";
            const extend = kind === "延长";
            const inst = controlValue(node, "instrumental") === true;
            setFieldHidden(node, "continue_at", kind !== null && !extend);
            setFieldHidden(node, "instrumental", extend);
            setFieldHidden(node, "vocal_gender", kind !== null && !extend && inst);
            for (const name of ["duration", "title", "tags", "negative_tags"]) {
                setFieldHidden(node, name, !custom);
            }
            setFieldHidden(node, "audio_path", kind === "生成音乐");
        });
        return;
    }
    if (t === "SynVowDyHome") {
        bindByWidgets(node, ["mode"], () => {
            const mode = controlValue(node, "mode");
            setFieldHidden(node, "count", mode !== null && mode !== "最新作品");
            setFieldHidden(node, "page", mode !== null && mode !== "页码获取");
            setFieldHidden(node, "page_size", mode !== null && mode !== "页码获取");
            setFieldHidden(node, "start", mode !== null && mode !== "区间获取");
            setFieldHidden(node, "end", mode !== null && mode !== "区间获取");
        });
    }
}

function enhanceNode(node) {
    if (node.type !== "SynVowDyHome" && node.type !== "PresetGallery") addCancelWidget(node);
    bindWidgetOptions(node);
}

function migrateSynVowWorkflow(graph) {
    for (const node of graph.nodes || []) {
        const values = node.widgets_values;
        if (!Array.isArray(values)) continue;
        if (node.type === "SynVowSeedance2Video") {
            node.type = "SynVowSeedance";
            if (node.properties) node.properties["Node name for S&R"] = node.type;
            if (values[1] === "seedance2.0") values[1] = "seedance-2.0";
            if (typeof values[6] === "boolean") values.splice(6, 1);
            if (node.inputs?.[8]?.name === "video_path" || node.inputs?.length === 8) {
                node.inputs.splice(8, 0, { name: "image_9", type: "IMAGE", shape: 7, link: null });
                for (const link of graph.links || []) {
                    if (Array.isArray(link) && link[3] === node.id && link[4] >= 8) link[4]++;
                    else if (link.target_id === node.id && link.target_slot >= 8) link.target_slot++;
                }
            }
        }
        if (node.type === "SynVowSeedance" && values[1] === "seedance2.0-全能" && values[6] === "quan_neng" && values[7] === "标准") {
            values[1] = "seedance-2.0";
            values.splice(6, 2);
        }
        if (!node.type?.startsWith("SynVowNanoBanana")) continue;
        if (N2_ASPECTS.includes(values[1]) && N_SIZES.includes(values[2])) {
            const [model, aspect, size, ...rest] = values;
            if ((node.type.endsWith("_IBatch") || node.type.endsWith("_TIBatch")) && typeof rest[0] === "string") {
                rest.push(rest.shift());
            }
            node.widgets_values = [model, "生成", aspect, size, "auto", ...rest];
            if (node.widgets_values_named) {
                Object.assign(node.widgets_values_named, { generation_mode: "生成", background: "auto" });
            }
        }
        const model = node.widgets_values[0];
        if (typeof model === "string" && !model.startsWith("全能")) {
            node.widgets_values[0] = nanoLabels[model] || model;
            if (node.widgets_values_named) node.widgets_values_named.model_type = node.widgets_values[0];
        }
    }
}

const nanoLabels = {
    "nano-banana-3-wd": "全能N3-稳定", "nano-banana-3-dj": "全能N3-低价",
    "nanobanana2-qy": "全能N2-企业", "nanobananapro-qy": "全能Npro-企业",
    "nanobanana2.1-qy": "全能N2.1-企业", "nanobanana2.1-dj": "全能N2.1-低价",
    "nanobanana2.1-wd": "全能N2.1-稳定", "nanobanana2.1-gf": "全能N2.1-官方",
    "nano-banana-2-2605": "全能N2-低价", "nano-banana-pro-2605": "全能Npro-低价",
    "nano-banana-2-稳定": "全能N2-稳定", "nano-banana-2-官方": "全能N2-官方",
    "nano-banana-pro-稳定": "全能Npro-稳定", "nano-banana-pro-官方": "全能Npro-官方",
    "gemini-3.1-flash-image-preview-ch": "全能N2-超惠",
};

app.registerExtension({
    name: "SynVow.CancelPoll",

    beforeConfigureGraph: migrateSynVowWorkflow,

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (!SYNVOW_NODE_TYPES.has(nodeData.name)) return;
        const orig = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const result = orig?.apply(this, arguments);
            setTimeout(() => enhanceNode(this), 0);
            return result;
        };

        const onConnectionsChange = nodeType.prototype.onConnectionsChange;
        nodeType.prototype.onConnectionsChange = function (...args) {
            const result = onConnectionsChange?.apply(this, args);
            if (this._svRefreshInputs && !this._svRefreshQueued) {
                this._svRefreshQueued = true;
                queueMicrotask(() => {
                    this._svRefreshQueued = false;
                    bindWidgetOptions(this);
                });
            }
            return result;
        };

        const origConfigure = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function () {
            const result = origConfigure?.apply(this, arguments);
            setTimeout(() => enhanceNode(this), 0);
            return result;
        };
    },

    async setup() {
        setTimeout(() => {
            for (const node of app.graph._nodes || []) {
                if (SYNVOW_NODE_TYPES.has(node.type)) enhanceNode(node);
            }
        }, 500);
    },

    afterConfigureGraph() {
        setTimeout(() => {
            for (const node of app.graph._nodes || []) {
                if (SYNVOW_NODE_TYPES.has(node.type)) enhanceNode(node);
            }
        }, 0);
    },
});
