const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { test } = require("node:test");

function source(name) {
    return fs.readFileSync(require.resolve("../web/" + name + ".js"), "utf8")
        .replace(/^import .*$/gm, "").replace(/^export /gm, "");
}

test("legacy workflow migration preserves links and is idempotent", () => {
    let extension;
    const ctx = { app: { registerExtension(e) { extension = e; } } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    const graph = {
        nodes: [
            { type: "SynVowNanoBanana_TIBatch", widgets_values: ["nanobanana2-qy", "9:16", "2K", "reverse", 42, "fixed"] },
            { type: "SynVowSeedance2Video", id: 2, inputs: [...Array(8), { name: "video_path" }],
              widgets_values: ["prompt", "seedance2.0", "adaptive", "5", "720p", true, false, 123, "fixed"] },
            { type: "SynVowSeedance", widgets_values: ["", "seedance2.0-全能", "adaptive", "5", "720p", true, "quan_neng", "标准", 77] },
        ],
        links: [[5, 1, 0, 2, 8, "STRING"]],
    };
    extension.beforeConfigureGraph(graph);
    extension.beforeConfigureGraph(graph);
    assert.deepEqual([...graph.nodes[0].widgets_values], ["全能N2-企业", "生成", "9:16", "2K", "auto", 42, "fixed", "reverse"]);
    assert.equal(graph.links[0][4], 9);
    assert.equal(graph.nodes[1].widgets_values[6], 123);
    assert.equal(graph.nodes[2].widgets_values[6], 77);
    const widgets = ["model_type", "generation_mode", "image_size", "prompt"].map(name => ({ name, options: {} }));
    const [model, mode, size, prompt] = widgets;
    model.value = "全能N3-稳定";
    mode.value = "放大";
    size.value = "8K";
    ctx.bindWidgetOptions({ type: "SynVowNanoBanana", widgets, inputs: [{ name: "prompt", widget: { name: "prompt" } }], disconnectInput: assert.fail });
    assert(prompt.hidden);
    model.value = "全能N3-低价";
    model.callback();
    assert(!prompt.hidden && mode.hidden);
    assert.equal(size.value, "2K");
    assert.equal(mode.value, "生成");
    model.value = "全能N3-稳定";
    model.callback();
    assert(!mode.hidden && !prompt.hidden);
    assert.equal(mode.value, "生成");
});

test("consumption records load details on demand, retry, and ignore stale pages", async () => {
    const tick = () => new Promise(resolve => setImmediate(resolve));
    const calls = [], copied = [];
    const elements = new Map();
    function $el(name, attrs = {}, children = []) {
        const el = {
            ...attrs, children, isConnected: true, style: {}, classList: { add() {} },
            addEventListener() {}, getBoundingClientRect: () => ({ left: 500, top: 10 }),
            appendChild(child) { this.children.push(child); },
            replaceChildren(...next) { this.children = next; },
            remove() { this.isConnected = false; },
            querySelector(key) { return elements.get("div" + key); },
        };
        elements.set(name, el);
        return el;
    }
    const item = { id: 11, created_at: "charged", task_created_at: "created", status: 1, amount: 1,
        has_request: true, has_response: true, source: { result: { image_urls: ["https://test/result.png"] } } };
    const page = name => ({ code: 200, data: { total: 25, list: [{ ...item, model_name: name }] } });
    let finishOld;
    const ctx = {
        $el, injectStyle() {}, paginationCss: () => "", fmtTime: String, getToken: () => "mock",
        document: { body: $el("body"), querySelector: () => elements.get("div.sv-cr-usage") },
        window: { innerHeight: 800 }, navigator: { clipboard: { writeText: text => copied.push(text) } },
        setTimeout() {}, Option: class {},
        async authedGet(path) {
            calls.push(path);
            if (path === "/account/team") return { data: { owned: [{ member_id: 3, status: 2 }] } };
            if (path.endsWith("/11")) return { code: 200, data: { request_body: '{"p":1}', client_response: "reply" } };
            if (path.includes("member_id=3")) return page("filtered");
            if (path.includes("page=2")) return new Promise(resolve => { finishOld = resolve; });
            if (calls.length === 2) throw Error("offline");
            return page("initial");
        },
    };
    vm.runInNewContext(source("synvow_consumption_records"), ctx);
    ctx.showConsumptionRecordsDialog();
    await tick();
    assert.match(calls[1], /view=list/);
    await elements.get("button.sv-cr-link").onclick();
    const row = elements.get("div.sv-cr-row").children;
    assert.equal(row.length, 11);
    assert.equal(row[0].textContent, "charged");
    assert.equal(row[1].textContent, "created");
    await row[7].onclick();
    assert.equal(elements.get("img.sv-cr-preview-media").src, "https://test/result.png");
    for (const button of row.slice(9)) {
        await button.onclick({ currentTarget: button, stopPropagation() {} });
        await elements.get("button.sv-cr-link").onclick();
    }
    assert.equal(calls.filter(p => p.endsWith("/11")).length, 1);
    assert.equal(JSON.parse(copied[0]).p, 1);
    assert.equal(copied[1], "reply");
    const pending = elements.get("button.sv-cr-page-btn").onclick();
    const filter = elements.get("select.sv-cr-filter");
    filter.value = "3";
    filter.onchange();
    await tick();
    finishOld(page("stale"));
    await pending;
    assert.equal(elements.get("div.sv-cr-model").textContent, "filtered");
});

class DynamicNode {
    inputs = [];
    disconnected = [];
    addInput(name, type, options) { this.inputs.push({ name, type, ...options, link: null }); }
    disconnectInput(i) {
        this.disconnected.push(this.inputs[i].link);
        this.inputs[i].link = null;
    }
    removeInput(i) {
        assert.equal(this.inputs[i].link, null);
        this.inputs.splice(i, 1);
    }
}

test("linked models preserve valid batch inputs and disconnect only unused ones", async () => {
    let extension;
    const ctx = { queueMicrotask, app: { registerExtension(e) { extension = e; } } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    class Node extends DynamicNode {}
    const node = new Node();
    node.type = "SynVowNanoBanana_TIBatch";
    await extension.beforeRegisterNodeDef(Node, { name: node.type });
    const values = { model_type: "全能N3-低价", generation_mode: "放大", image_size: "8K", prompt_order: "reverse" };
    node.widgets = Object.entries(values).map(([name, value]) => ({ name, value, options: {} }));
    node.inputs = ["model_type", "generation_mode", "image_size", "prompts_list"]
        .map((name, link) => ({ name, link }));
    const model = { type: "PrimitiveNode", widgets: [{ value: "全能N3-稳定" }] };
    const mode = { type: "PrimitiveNode", widgets: [{ value: "放大" }] };
    node.getInputNode = i => [model, mode][i];
    const prompts = node.inputs[3];
    prompts.label = "提示词";
    ctx.bindWidgetOptions(node);
    assert(!node.inputs.includes(prompts));
    assert.deepEqual(node.disconnected, [3]);
    assert(node.widgets[3].hidden);
    mode.widgets[0].value = "生成";
    node.widgets[1].callback();
    assert.equal(node.inputs[3].label, "提示词");
    assert(!node.widgets[3].hidden);
    model.type = "RuntimeModel";
    node.onConnectionsChange();
    await Promise.resolve();
    assert(!node.widgets[1].hidden);
    assert.equal(node.inputs[3].label, "提示词");
    node.inputs[0].link = null;
    node.onConnectionsChange();
    await Promise.resolve();
    assert(node.widgets[1].hidden);
    assert.equal(node.widgets[1].value, "生成");
    assert.equal(node.widgets[2].value, "8K");
    assert.deepEqual(node.inputs.map(s => s.link), [null, 2, null]);
    assert.deepEqual(node.disconnected, [3, 1]);
});

test("widget inputs disconnect when hidden and keep their serialized value", () => {
    const ctx = { app: { registerExtension() {} } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    const node = new DynamicNode();
    node.type = "SynVowSuno6";
    const task = { name: "task_kind", value: "生成音乐" };
    const audio = { name: "audio_path", value: "demo.wav" };
    node.widgets = [task, audio];
    node.inputs = [{ name: audio.name, widget: { name: audio.name }, link: 7 }];
    ctx.bindWidgetOptions(node);
    assert(audio.hidden);
    assert.deepEqual(node.disconnected, [7]);
    task.value = "翻唱";
    task.callback();
    assert(!audio.hidden);
    assert.equal(audio.value, "demo.wav");
    assert.equal(node.inputs[0].link, null);
});

test("audio modes restore empty inputs without reconnecting old links", () => {
    const ctx = { app: { registerExtension() {} } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    const inputs = ["audio_path_1", "audio_path_2", "video_path"].map((name, link) => ({ name, link }));
    const widgets = [{ name: "model", value: "seed-audio-1.5" }, { name: "audio_mode", value: "音频分轨" }];
    const node = Object.assign(new DynamicNode(), { type: "SynVowDoubaoAudio", inputs, widgets });
    ctx.bindWidgetOptions(node);
    assert.equal(inputs[0].label, undefined);
    assert.equal(inputs.length, 1);
    assert.deepEqual(node.disconnected, [2, 1]);
    widgets[1].value = "多模态参考";
    widgets[1].callback();
    assert.deepEqual(inputs.map(s => s.name), ["audio_path_1", "video_path", "audio_path_2"]);
    assert.deepEqual(inputs.map(s => s.link), [0, null, null]);
});

test("Seedance and Suno preserve saved workflow choices", async () => {
    let ext;
    const ctx = { app: { registerExtension(e) { ext = e; } } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    const graph = JSON.parse(fs.readFileSync(require.resolve("../workflows/seedance2.5.json"), "utf8"));
    const suno = { type: "SynVowSuno6", widgets_values: ["翻唱", "灵感", "v6-mini"] };
    const saved = { type: "SynVowSeedance25", inputs: [{ name: "generate_audio", widget: { name: "generate_audio" }, link: 5 }],
        widgets_values: ["p", "sd2.6-flash-特惠版", "1:1", "30", "1080p", false, 42],
        widgets_values_named: { generate_audio: false } };
    graph.nodes.push(suno, saved);
    ext.beforeConfigureGraph(graph);
    ext.beforeConfigureGraph(graph);
    assert.equal(suno.widgets_values[2], "v6");
    assert.equal(saved.type, "SynVowSeedance");
    assert.equal(saved.widgets_values[1], "sd2.6-flash-特惠版");
    assert.equal(saved.widgets_values_named.with_audio, false);
    assert.deepEqual(saved.inputs[0], { name: "with_audio", widget: { name: "with_audio" }, link: 5 });
    const legacy = graph.nodes.find(n => n.type === "SynVowSeedance");
    assert.deepEqual(legacy.widgets_values.slice(1, 5), ["seedance-2.5", "9:16", "5", "720p"]);
    class Node extends DynamicNode {}
    const name = "SynVowSeedance";
    const rule = { resolutions: ["720p", "1080p"], ratios: ["16:9"], images: 21, seconds: 30 };
    const mini = { ...rule, images: 9, seconds: 15, audio: "with_audio" };
    const required = {
        model: [[], { sv_rules: { standard: { ...rule, resolutions: [...rule.resolutions, "4k"] }, flash: { ...rule, images: 9 }, mini } }],
        duration: [Array.from({ length: 27 }, (_, i) => String(i + 4)), { default: "5" }],
        ratio: [rule.ratios, { default: "16:9" }],
        resolution: [rule.resolutions, { default: "720p" }],
    };
    const optional = Object.fromEntries(Array.from({ length: 21 }, (_, i) => ["image_" + (i + 1), ["IMAGE"]]));
    await ext.beforeRegisterNodeDef(Node, { name, input: { required, optional } });
    const widgets = ["model", "resolution", "ratio", "with_audio", "duration"].map(name => ({ name, options: {} }));
    const [model, res, ratio, audio] = widgets;
    model.value = "standard";
    res.value = "4k";
    ratio.value = "adaptive";
    const node = Object.assign(new Node(), { type: name, widgets });
    ctx.bindWidgetOptions(node);
    assert.equal(node.inputs.length, 21);
    node.inputs[9].link = 123;
    model.value = "flash";
    model.callback();
    assert.equal(node.inputs.length, 9);
    assert.equal(node.inputs.at(-1).name, "image_9");
    assert.equal(res.value, "720p");
    assert.equal(ratio.value, "16:9");
    assert(audio.hidden);
    model.value = "mini";
    model.callback();
    assert(!audio.hidden);
    assert.equal(widgets[4].options.values.at(-1), "15");
    assert.equal(node.inputs.length, 9);
    assert.deepEqual(node.disconnected, [123]);
    model.value = "standard";
    model.callback();
    assert.equal(node.inputs.length, 21);
    assert.equal(node.inputs[9].name, "image_10");
    assert.equal(node.inputs[9].link, null);
});

test("phone binding gates reminder changes and only valid amounts are saved", async () => {
    const calls = [];
    const data = { enabled: false, threshold: 10, min: 1, max: 100, available: true };
    const ctx = {
        $el: (name, attrs) => ({ ...attrs, setAttribute(k, v) { this[k] = v; }, focus() {} }), getToken: () => "token",
        authedGet: async () => ({ code: 200, data }),
        putJson: async (path, body) => {
            calls.push([path, body.enabled, body.threshold]);
            return { code: 200, data: { ...data, ...body } };
        },
    };
    vm.runInNewContext(source("synvow_profile"), ctx);
    const row = {
        isConnected: true, querySelectorAll: () => [],
        replaceChildren(...items) { this.items = items; },
        append(item) { this.items.push(item); },
    };
    await ctx.renderReminder(row, "token", false);
    assert(row.items[1].disabled);
    assert.equal(row.items[2], "请先绑定手机号");
    await ctx.renderReminder(row, "token", true);
    assert.equal(row.items[3].textContent, "10.00");
    await row.items[1].onclick();
    assert.equal(row.items[1]["aria-checked"], "true");
    row.items[5].onclick();
    assert(row.items[1].disabled);
    row.items[3].onkeydown({ key: "Escape" });
    assert(!row.items[1].disabled);
    row.items[5].onclick();
    row.items[3].valueAsNumber = 2.345;
    await row.items[5].onclick();
    assert.equal(calls.length, 1);
    row.items[3].valueAsNumber = 2.34;
    await row.items[5].onclick();
    assert.equal(row.items[3].textContent, "2.34");
    await row.items[1].onclick();
    assert.deepEqual(calls, [["/account/balance-reminder", true, 10],
        ["/account/balance-reminder", true, 2.34], ["/account/balance-reminder", false, 2.34]]);
});
