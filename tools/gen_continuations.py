# Rebuild of the 40 continuation spreads (user instruction 2026-12-15: "追加40" rebuild).
# Every spread gets its own authored scene: distinct anchors (4 layout families),
# a themed parallelogram prop built from parts, and its own palette.
# Delivered spreads 1-2 of each story are NOT touched.
import json, copy, pathlib

BASE = pathlib.Path(__file__).resolve().parent.parent / "cartridges"

LAYOUTS = [
    # A: delivered spread_02 geometry family
    {"v": [0.0, 0.034, -0.58], "l": [0.0, 0.036, 0.52], "t": [1.15, 0.034, 1.05], "f": [-1.05, 0.034, 0.45]},
    # B: delivered spread_01 geometry family
    {"v": [0.0, 0.034, -0.58], "l": [0.0, 0.036, 0.56], "t": [1.15, 0.034, 1.05], "f": [-1.05, 0.034, 0.45]},
    # C: mirrored meadow
    {"v": [-0.55, 0.034, -0.62], "l": [0.55, 0.036, 0.42], "t": [-1.15, 0.034, 1.02], "f": [1.02, 0.034, 0.5]},
    # D: centre-front tab
    {"v": [0.5, 0.034, -0.6], "l": [-0.5, 0.036, 0.5], "t": [0.1, 0.034, 1.12], "f": [-1.1, 0.034, 0.35]},
]

def part(size, off, front, back):
    return {"size": size, "pivotOffset": off, "frontColor": front, "backColor": back}

def slab(c="#d9ccb8", b="#b8ab97", w=1.12):
    return part([w, 0.026, 0.54], [0, 0.013, 0], c, b)

THEMES = {
    "house": lambda c1, c2, c3: [slab(), part([0.74, 0.62, 0.44], [0, 0.336, 0], c1, c1), part([0.88, 0.18, 0.5], [0, 0.736, 0], c2, c2), part([0.22, 0.34, 0.22], [0.24, 0.996, -0.06], c3, c3)],
    "tower": lambda c1, c2, c3: [slab(w=0.9), part([0.4, 0.95, 0.4], [0, 0.5, 0], c1, c1), part([0.2, 0.2, 0.2], [0, 0.92, 0], c3, c3), part([0.54, 0.22, 0.54], [0, 1.1, 0], c2, c2)],
    "tree": lambda c1, c2, c3: [slab(w=0.8), part([0.12, 0.5, 0.12], [0, 0.28, 0], c1, c1), part([0.56, 0.6, 0.56], [0, 0.82, 0], c2, c2), part([0.38, 0.38, 0.38], [0.1, 1.18, 0], c3, c3)],
    "boat": lambda c1, c2, c3: [part([0.95, 0.2, 0.36], [0, 0.12, 0], c1, c1), part([0.06, 0.72, 0.06], [0, 0.55, 0], c3, c3), part([0.52, 0.56, 0.04], [0.12, 0.62, 0], c2, c2)],
    "gate": lambda c1, c2, c3: [slab(w=1.0), part([0.12, 0.82, 0.12], [-0.36, 0.43, 0], c1, c1), part([0.12, 0.82, 0.12], [0.36, 0.43, 0], c1, c1), part([0.98, 0.15, 0.18], [0, 0.9, 0], c2, c2), part([0.7, 0.1, 0.14], [0, 0.72, 0], c3, c3)],
    "bridge": lambda c1, c2, c3: [part([1.15, 0.08, 0.42], [0, 0.18, 0], c1, c1), part([1.15, 0.1, 0.06], [0, 0.36, 0.18], c2, c2), part([1.15, 0.1, 0.06], [0, 0.36, -0.18], c2, c2), part([0.1, 0.2, 0.4], [-0.45, 0.08, 0], c3, c3), part([0.1, 0.2, 0.4], [0.45, 0.08, 0], c3, c3)],
    "coffin": lambda c1, c2, c3: [slab(w=0.95), part([0.56, 0.24, 1.02], [0, 0.15, 0], c1, c1), part([0.5, 0.07, 0.94], [0, 0.31, 0], c2, c2), part([0.2, 0.12, 0.3], [0, 0.42, -0.2], c3, c3)],
    "castle": lambda c1, c2, c3: [slab(w=1.15), part([1.0, 0.55, 0.3], [0, 0.3, 0], c1, c1), part([0.22, 0.88, 0.22], [-0.44, 0.46, 0], c2, c2), part([0.22, 0.88, 0.22], [0.44, 0.46, 0], c2, c2), part([0.3, 0.2, 0.34], [0, 0.68, 0], c3, c3)],
    "tent": lambda c1, c2, c3: [slab(w=0.95), part([0.82, 0.56, 0.7], [0, 0.3, 0], c1, c1), part([0.08, 0.78, 0.08], [0, 0.42, 0], c2, c2), part([0.3, 0.2, 0.3], [0.3, 0.12, 0.2], c3, c3)],
    "mountain": lambda c1, c2, c3: [slab(w=1.0), part([0.82, 0.72, 0.62], [0, 0.38, 0], c1, c1), part([0.46, 0.32, 0.42], [0.05, 0.82, 0], c2, c2), part([0.3, 0.24, 0.3], [-0.42, 0.14, 0.1], c3, c3)],
    "well": lambda c1, c2, c3: [slab(w=0.85), part([0.5, 0.4, 0.5], [0, 0.22, 0], c1, c1), part([0.08, 0.62, 0.08], [-0.22, 0.55, 0], c2, c2), part([0.08, 0.62, 0.08], [0.22, 0.55, 0], c2, c2), part([0.62, 0.1, 0.56], [0, 0.9, 0], c3, c3)],
    "bookshelf": lambda c1, c2, c3: [slab(w=1.0), part([0.95, 0.85, 0.24], [0, 0.45, 0], c1, c1), part([0.16, 0.5, 0.18], [-0.3, 0.35, 0.04], c2, c2), part([0.14, 0.42, 0.18], [-0.08, 0.31, 0.04], c3, c3), part([0.15, 0.55, 0.18], [0.16, 0.38, 0.04], c2, c2), part([0.13, 0.38, 0.18], [0.36, 0.29, 0.04], c3, c3)],
}

def preset_for(anchor):
    ax, _, az = anchor
    return {"position": [round(ax + (1.0 if ax >= 0 else -1.0), 2), 2.0, round(az + 2.55, 2)],
            "target": [ax, 0.45, az], "fov": 32}

def build(story_id, n, spec, base, emotions):
    title, caption, layout_i, pageL, pageR, bg, vf, link, tab, flap = spec
    L = LAYOUTS[layout_i]
    vl, vc, vb, vw, vh = vf
    theme, lc1, lc2, lc3 = link
    stem = f"{story_id}_s{n}"
    gimmicks = [
        {"id": f"{stem}_vfold", "type": "v_fold", "anchor": L["v"], "range": [0.12, 0.82], "easing": "smoothstep",
         "params": {"wingWidth": vw, "wingHeight": vh, "foldAngleDeg": 35, "closedPitchDeg": -88.2,
                    "leftColor": vl, "rightColor": vc, "backColor": vb},
         "interactive": {"focusPreset": f"{stem}_vfold", "tapPitchDeltaDeg": 5}},
        {"id": f"{stem}_link", "type": "parallelogram_link", "anchor": L["l"], "range": [0.22, 0.9], "easing": "easeOutCubic",
         "params": {"armLength": 0.74, "armSpacingZ": 0.34, "closedPitchDeg": 86, "openPitchDeg": 14, "keepPropLevel": True,
                    "armAColor": lc1, "armBColor": lc2},
         "prop": {"parts": THEMES[theme](lc1, lc2, lc3)},
         "interactive": {"focusPreset": f"{stem}_link", "tapPitchDeltaDeg": 8}},
        {"id": f"{stem}_tab", "type": "pull_tab", "anchor": L["t"], "range": [0.42, 1.0], "easing": "easeOutCubic",
         "params": {"tabWidth": 0.48, "tabHeight": 0.022, "tabDepth": 0.72, "closedOffset": [0, 0, 0], "openOffset": [0.5, 0, 0],
                    "frontColor": tab[0], "backColor": tab[1]},
         "interactive": {"focusPreset": f"{stem}_tab", "extraSlide": [0.22, 0, 0]}},
        {"id": f"{stem}_flap", "type": "flap", "anchor": L["f"], "range": [0.5, 1.0], "easing": "smoothstep",
         "params": {"width": 0.72, "height": 0.022, "depth": 0.56, "hingeEdge": "top", "closedAngleDeg": 0, "openAngleDeg": -115,
                    "frontColor": flap[0], "backColor": flap[1]},
         "interactive": {"focusPreset": f"{stem}_flap", "extraAngleDeg": -22}},
    ]
    presets = {"overview": copy.deepcopy(base["camera"]["focusPresets"]["overview"])}
    for g in gimmicks:
        presets[g["id"]] = preset_for(g["anchor"])
    cart = {
        "schemaVersion": "1.2.0",
        "cartridgeId": f"{story_id}_spread_{n:02d}",
        "title": title,
        "meta": {"storyId": story_id, "spreadIndex": n - 1, "defaultSpreadT": 0.86},
        "book": {"pageWidth": 2.4, "pageDepth": 3.2, "pageThickness": 0.032, "maxClosedAngleDeg": 88,
                 "leftPage": {"range": [0, 1], "easing": "blendedSmooth", "frontColor": pageL, "backColor": "#4a2c24"},
                 "rightPage": {"range": [0, 1], "easing": "blendedSmooth", "frontColor": pageR, "backColor": "#4a2c24"}},
        "environment": {"backgroundColor": bg, "fog": {"color": bg, "near": 11, "far": 25}},
        "camera": {"basePosition": base["camera"]["basePosition"], "baseTarget": base["camera"]["baseTarget"],
                   "fov": base["camera"]["fov"], "focusPresets": presets},
        "gimmicks": gimmicks,
        "text": {"caption": caption},
    }
    if emotions:
        cart["meta"]["emotions"] = copy.deepcopy(emotions)
    return cart

# spec: (title, caption, layout, pageL, pageR, bg, vfold(L,R,B,W,H), link(theme,c1,c2,c3), tab(F,B), flap(F,B))
SPECS = {
"story_01": [
 ("レンガの家が完成する日", "三匹めの子豚は、毎日少しずつレンガを積みました。丈夫で暖かい家が、ついに完成しました。", 2, "#f2e5d0", "#ecdcc3", "#1d1412", ("#a8563c", "#b06249", "#7e3b28", 1.3, 1.3), ("house", "#b8553f", "#5b6470", "#8f3d2b"), ("#d98245", "#b0632e"), ("#4b525c", "#f2a65a")),
 ("オオカミと煙突", "オオカミは屋根に登り、煙突から入ろうとしました。子豚たちは、お鍋にお湯を沸かして待ちました。", 3, "#efe0cc", "#e8d5b8", "#191008", ("#6b4a35", "#7a563e", "#4c3222", 1.45, 1.2), ("house", "#a34a34", "#454e59", "#7e3220"), ("#c96f35", "#a5571f"), ("#3f464f", "#e8944a")),
 ("お鍋の罠", "オオカミは煙突を滑り落ちて、熱いお鍋に真っ逆さま。驚いて、森の奥へ逃げていきました。", 0, "#f2e5d0", "#ecdcc3", "#160f0c", ("#7a4a30", "#8a5638", "#57331f", 1.25, 1.35), ("well", "#8a8d90", "#6e4a2f", "#4b525c"), ("#e07b39", "#b85f27"), ("#59392a", "#f7b267")),
 ("三匹の新しい暮らし", "三匹はレンガの家で一緒に暮らし始めました。もう、オオカミを恐れることはありません。", 1, "#f6ecd8", "#f0e2c6", "#14201a", ("#8b9870", "#9ca880", "#636e4d", 1.4, 1.42), ("house", "#c05a41", "#66707c", "#9c4030"), ("#e8a04c", "#c47f30"), ("#5b6470", "#f2c14e")),
],
"story_02": [
 ("犬との出会い", "道の途中で、犬が声をかけました。きびだんごを分けると、犬は家来になると誓いました。", 2, "#f4ecd8", "#eee0c2", "#16211a", ("#7d9b6a", "#8fae7c", "#5d7a4e", 1.35, 1.3), ("tree", "#6e4a2f", "#4e7a3d", "#5d8a48"), ("#d9a441", "#b9862f"), ("#7a4a2f", "#e8c87a")),
 ("サルとキジが仲間に", "サルとキジも、きびだんごで仲間になりました。四人の足取りは、鬼ヶ島へ向かって軽くなりました。", 3, "#f2e8d2", "#ecdcba", "#131c22", ("#5d7a8a", "#6d8c9c", "#425c68", 1.45, 1.25), ("bridge", "#8a6a45", "#6e5638", "#573f28"), ("#e0aa4e", "#c08c34"), ("#4e5a68", "#a8c8d8")),
 ("鬼ヶ島の戦い", "鬼ヶ島では、鬼たちが待ち構えていました。犬が噛み、サルが引っかき、キジが空から襲い、桃太郎が刀を振るいました。", 0, "#eeddcc", "#e6d2b4", "#1c1016", ("#8a4a4a", "#9c5858", "#683434", 1.3, 1.45), ("gate", "#7a3b2e", "#57302a", "#8a5a3a"), ("#d94f3d", "#b03a2a"), ("#3d3d55", "#e8e0d0")),
 ("宝物と帰村", "鬼は降参し、宝物を差し出しました。桃太郎は村へ戻り、おじいさんとおばあさんと、幸せに暮らしました。", 1, "#f6ecd8", "#f0e2c6", "#18202c", ("#c8a24a", "#d4b25e", "#9c7c34", 1.4, 1.35), ("boat", "#8a5a34", "#f0e6d2", "#6e4a2f"), ("#e8b84e", "#c89c34"), ("#a33b2e", "#f2d492")),
],
"story_03": [
 ("山の動物たち", "金太郎は山の動物たちと仲良しでした。うさぎや鹿や熊が、毎日遊びに来ました。", 2, "#f4ecd8", "#eee0c2", "#16211a", ("#6d9b5d", "#7fae70", "#4e7a42", 1.4, 1.35), ("tree", "#6e4a2f", "#3f7a34", "#4e8a42"), ("#e0aa4e", "#c08c34"), ("#8a5a34", "#d8e8b0")),
 ("相撲大会", "今日は山の相撲大会です。金太郎は大きな熊と対戦し、見事に投げ飛ばしました。", 3, "#f2e5ce", "#ecd8b4", "#1a140e", ("#b08a5a", "#c09c68", "#86653e", 1.45, 1.2), ("tent", "#c8b088", "#8a6a45", "#a33b2e"), ("#d94f3d", "#b03a2a"), ("#5b4a35", "#f0deb8")),
 ("谷川の大きな鯉", "谷川では大きな鯉が泳いでいました。金太郎は鯉の背に乗って、滝の近くまで行きました。", 0, "#eaf0e2", "#dfe8d2", "#0f1e24", ("#4a7a8a", "#5a8a9c", "#345a68", 1.35, 1.3), ("bridge", "#7a6a55", "#5d5244", "#453b30"), ("#e86a4a", "#c45236"), ("#2f4a5a", "#bfe0ea")),
 ("都への旅立ち", "立派に育った金太郎は、都へ旅立つことになりました。動物たちが見送る中、山を下りていきました。", 1, "#f6ecd8", "#f0e2c6", "#1c1a26", ("#7a6a9b", "#8a7cae", "#5a4e7a", 1.4, 1.42), ("gate", "#8a3b2e", "#6e2f24", "#a85a3a"), ("#e8b84e", "#c89c34"), ("#4a3b5d", "#e8d8a8")),
],
"story_04": [
 ("虎になった李徴", "李徴は山の中で目覚めました。自分の姿が虎に変わっていることに、彼は震えました。", 2, "#e8e4d2", "#dcd6bc", "#101812", ("#4a5d42", "#5a6e50", "#34422e", 1.4, 1.45), ("mountain", "#5d5d55", "#e8e4da", "#45453e"), ("#c8b060", "#a8903f"), ("#2f3a2f", "#d8cfa8")),
 ("旧友との再会", "通りかかった袁傪に、李徴は草むらから声をかけました。旧友は驚きながらも、馬を止めました。", 3, "#eae6d4", "#ded8c0", "#121a14", ("#5d6e4a", "#6d8058", "#42522f", 1.3, 1.35), ("tree", "#5d4a35", "#3f5a34", "#4e6e42"), ("#b8a468", "#96854e"), ("#3a3226", "#e0d4a0")),
 ("詩を託す", "李徴は、自分の詩を書き留めてほしいと頼みました。かつての才は、虎の姿でも消えていませんでした。", 0, "#eee8d6", "#e2dac2", "#14141e", ("#6a6a7a", "#7a7a8c", "#4e4e5e", 1.35, 1.3), ("bookshelf", "#6e5136", "#a33b2e", "#3d5a80"), ("#e8dcc0", "#c8b890"), ("#33333f", "#d8cfa8")),
 ("夜明けの別れ", "夜明けが近づき、李徴は山の奥へ去りました。袁傪は、友の詩を胸に、旅を続けました。", 1, "#f0e8d4", "#e6dcbe", "#1a1626", ("#8a7a9b", "#9c8cae", "#685a7c", 1.42, 1.4), ("mountain", "#6a6a72", "#f0ead8", "#4e4e58"), ("#e8c87a", "#c8a44e"), ("#3d3448", "#f0dfae")),
],
"story_05": [
 ("七人の小人の家", "白雪姫は、森の奥で小さな家を見つけました。七人の小人が帰ってきて、優しく迎えました。", 2, "#f4ecd8", "#eee0c2", "#14201a", ("#5d8a4e", "#6d9c5e", "#426838", 1.35, 1.35), ("house", "#a8763e", "#7a4a2f", "#8a5a34"), ("#e8a04c", "#c47f30"), ("#6e4a2f", "#f2d492")),
 ("魔女の毒林檎", "女王は行商人に化けて、毒の林檎を持ってきました。白雪姫は一口かじって、倒れてしまいました。", 3, "#eee4d0", "#e4d4b2", "#160f1a", ("#6a4a6e", "#7a5a80", "#4c334e", 1.3, 1.4), ("tree", "#573f28", "#7a2e2e", "#93392f"), ("#d92b2b", "#b01f1f"), ("#2f2438", "#e8b84e")),
 ("ガラスの棺", "小人たちは白雪姫をガラスの棺に寝かせ、森の中で見守り続けました。", 0, "#eef0e6", "#e0e4d2", "#0e1a1e", ("#7a9cae", "#8caec2", "#5a7a8c", 1.4, 1.3), ("coffin", "#8a94a0", "#d8ecf4", "#c8a24a"), ("#bcd8e4", "#94b4c2"), ("#4a5a68", "#eef6fa")),
 ("王子のキスと目覚め", "通りかかった王子が見守る中、白雪姫は目を覚ましました。森に、春の光が戻りました。", 1, "#f8f0dc", "#f2e4c4", "#1a2214", ("#a8c87a", "#bcd892", "#84a45e", 1.42, 1.42), ("gate", "#c8a24a", "#a8801f", "#e8c87a"), ("#f2c14e", "#d4a434"), ("#7a8a5a", "#fdf2c8")),
],
"story_06": [
 ("森の小道", "赤ずきんは、おばあさんの家へ向かいました。森の小道では、花が咲き、鳥が歌っていました。", 2, "#f4ecd8", "#eee0c2", "#14201a", ("#6d9b5d", "#7fae70", "#4e7a42", 1.4, 1.3), ("tree", "#6e4a2f", "#4e7a3d", "#c8434f"), ("#e84a5a", "#c43446"), ("#5d7a42", "#f2d492")),
 ("おばあさんの家", "先に着いたオオカミは、おばあさんの真似をしてベッドで待ちました。赤ずきんは、耳と目と口の大きさに気づきます。", 3, "#f0e4cc", "#e8d6b0", "#181008", ("#8a6a4a", "#9c7c58", "#685034", 1.3, 1.25), ("house", "#9c6a41", "#6e3b2e", "#7a4a35"), ("#d94f5a", "#b03a44"), ("#4b3a2c", "#e8c87a")),
 ("狩人の登場", "大きな口が開いたその時、狩人が飛び込んできました。おばあさんも赤ずきんも、無事に助け出されました。", 0, "#f2e8d2", "#ecdcba", "#101a12", ("#4e6e42", "#5d8050", "#38502c", 1.35, 1.4), ("gate", "#6e5136", "#573f28", "#7a5a3a"), ("#e0aa4e", "#c08c34"), ("#333f2f", "#d8e8b0")),
 ("花畑の帰り道", "帰り道、赤ずきんは花畑でおばあさんへの花束を作りました。今度は、寄り道をしすぎないように気をつけて。", 1, "#f8f0dc", "#f2e4c4", "#182214", ("#c87a9b", "#d88cae", "#9c5a7a", 1.42, 1.35), ("bridge", "#a88a68", "#8a6f4e", "#6e5638"), ("#f2c14e", "#d4a434"), ("#7a4a5a", "#fdeec8")),
],
"story_07": [
 ("バルコニーの誓い", "夜の庭で、ジュリエットはバルコニーから愛を語りました。ロミオは木陰から現れ、永遠を誓いました。", 2, "#ece4d4", "#e0d4b8", "#0d1024", ("#3d4a6e", "#4e5c84", "#2c3652", 1.35, 1.45), ("castle", "#8a7f74", "#6e655c", "#c8a24a"), ("#e8c87a", "#c8a44e"), ("#232a45", "#aebadb")),
 ("秘密の結婚", "二人は修道士のもとで、秘密の結婚をしました。二つの家の争いが終わる日を信じて。", 3, "#f0e8d6", "#e4dabd", "#141126", ("#5a4a7a", "#6a5a8c", "#42345e", 1.3, 1.35), ("gate", "#9c8a70", "#7a6a52", "#c8b088"), ("#f0deb8", "#d0bc90"), ("#37304d", "#e8dcc0")),
 ("決闘と追放", "しかし争いは止まず、友が倒れ、ロミオは復讐の末に追放されました。二人は引き裂かれました。", 0, "#e8dcc8", "#dccaa8", "#180d12", ("#7a3436", "#8a4244", "#5c2628", 1.4, 1.4), ("castle", "#6e5a52", "#54443e", "#7a2e2e"), ("#c8b8a0", "#a08c72"), ("#2c1e24", "#d8c8b0")),
 ("夜明けの和解", "墓所での悲劇ののち、二つの家はようやく和解しました。若い二人の愛は、街に平和を残しました。", 1, "#f2ead8", "#e8dcbc", "#191426", ("#9b8a6a", "#ae9c78", "#77664a", 1.42, 1.38), ("coffin", "#7a7268", "#b8ac96", "#c8a24a"), ("#e8c87a", "#c8a44e"), ("#40382e", "#f0e6cc")),
],
"story_08": [
 ("十万本の矢", "諸葛亮は霧の夜に船を出し、曹操軍から十万本の矢を借り受けました。藁人形が、矢でいっぱいになりました。", 2, "#e6e8da", "#d8dbc6", "#0c1620", ("#4a6a7a", "#5a7c8e", "#34505e", 1.45, 1.3), ("boat", "#7a5a34", "#e8e2d0", "#5d4a2f"), ("#c8bfa8", "#a2987c"), ("#22384a", "#9fc2d4")),
 ("苦肉の計", "黄蓋は偽りの降伏を用意し、火船の準備を整えました。すべては、東南の風を待つためです。", 3, "#eee2cc", "#e4d2ac", "#160f0a", ("#8a5a34", "#9c6c40", "#684226", 1.3, 1.3), ("tent", "#a88a5a", "#7a5f36", "#8a3b2e"), ("#e07b39", "#b85f27"), ("#3f3226", "#e8c87a")),
 ("東南の風", "諸葛亮が風を呼ぶと、東南の風が吹き始めました。周瑜は、ついに火攻めの号令を下しました。", 0, "#eae4d0", "#ded2b2", "#0f1a14", ("#5d7a5a", "#6d8c68", "#435c40", 1.4, 1.42), ("gate", "#7a3b2e", "#5c2a20", "#93392f"), ("#e8dcc0", "#c8b890"), ("#2f4238", "#bfe0c8")),
 ("赤壁の炎上", "火船が曹操の船団に突っ込み、長江は炎に包まれました。赤壁の戦いは、天下三分の始まりとなりました。", 1, "#f0dfc2", "#e8d0a4", "#1e0a06", ("#93392f", "#a84a38", "#6e2a20", 1.42, 1.45), ("boat", "#6e3a24", "#e86a2b", "#4e2a1a"), ("#f2762b", "#cc5416"), ("#33150e", "#ffb35c")),
],
"story_09": [
 ("黄巾の乱と義勇軍", "黄巾の乱が国を揺るがす中、劉備は義勇軍を募りました。張飛と関羽が、その呼びかけに応えました。", 2, "#f2e5ce", "#ecd8b4", "#181008", ("#b08a3a", "#c09c48", "#86652a", 1.4, 1.3), ("gate", "#8a5a34", "#6e4525", "#a8763e"), ("#e8b84e", "#c89c34"), ("#59392a", "#f2d492")),
 ("虎牢関の三英戦", "虎牢関では、呂布が立ちはだかりました。劉備・関羽・張飛の三人が力を合わせ、呂布と渡り合いました。", 3, "#eee0c6", "#e4d0a6", "#140e14", ("#7a4a52", "#8a5a64", "#5c343c", 1.35, 1.42), ("castle", "#7a6a5e", "#5d5049", "#8a3b2e"), ("#d94f3d", "#b03a2a"), ("#33262c", "#d8c8b0")),
 ("三顧の礼", "劉備は諸葛亮を迎えるため、三度その庵を訪ねました。孔明はついに、劉備の志に応えることにしました。", 0, "#eef0e2", "#e0e4ce", "#0e1a16", ("#7a9c8a", "#8cae9c", "#5a7c68", 1.3, 1.35), ("house", "#8a7350", "#5d6e4a", "#6e5a3a"), ("#bcd8c4", "#94b49e"), ("#3d4a3a", "#eef4dc")),
 ("天下三分の計", "諸葛亮は天下三分の計を説きました。三兄弟の旅は、新しい時代へ向かって続いていきます。", 1, "#f0e8d4", "#e4d8b6", "#12141f", ("#4a5a7a", "#5a6c8e", "#36425c", 1.42, 1.4), ("mountain", "#6a6a72", "#e8e4da", "#4e4e58"), ("#e8c87a", "#c8a44e"), ("#2c3247", "#cfd8ec")),
],
"story_10": [
 ("城の晩餐", "ベルは城で暮らし始めました。毎夜の晩餐で、野獣の優しい心に少しずつ気づいていきました。", 2, "#f0e6d2", "#e6d8ba", "#150f1e", ("#5a4a6e", "#6a5a80", "#42345e", 1.35, 1.4), ("castle", "#7a6a80", "#5d5068", "#c8a24a"), ("#f2c14e", "#d4a434"), ("#2c2438", "#e8dcc0")),
 ("図書室の贈り物", "野獣は、大きな図書室をベルに贈りました。本の世界に目を輝かせるベルを見て、野獣は静かに微笑みました。", 3, "#eee4ce", "#e2d4b0", "#12101c", ("#6e5a3d", "#806c4a", "#52422c", 1.3, 1.35), ("bookshelf", "#7a5a38", "#a33b2e", "#3d5a80"), ("#e8dcc0", "#c8b890"), ("#33291d", "#d8cfa8")),
 ("薔薇の庭の約束", "父の様子を見に帰るベルに、野獣は薔薇の庭で約束を交わしました。七日で戻ると。", 0, "#f4ecd8", "#eee0c2", "#141c12", ("#8a4a5e", "#9c5a6e", "#683446", 1.4, 1.38), ("gate", "#a83a4a", "#862c3a", "#c84a5a"), ("#e86a7a", "#c44a5c"), ("#4a2c38", "#f2c8d0")),
 ("魔法が解ける時", "倒れた野獣のもとへベルが駆け寄り、愛を告げた時、魔法が解けて王子の姿が戻りました。", 1, "#f8f0dc", "#f2e4c4", "#1a1826", ("#c8a24a", "#d8b45e", "#9c7c34", 1.42, 1.42), ("castle", "#9c8a6a", "#7a6a4e", "#e8c87a"), ("#fdf2c8", "#e8d492"), ("#4a4030", "#fdf6da")),
],
}

count = 0
for story_id, beats in SPECS.items():
    base = json.loads((BASE / f"{story_id}_spread_01.json").read_text())
    emotions = None
    s2 = json.loads((BASE / f"{story_id}_spread_02.json").read_text())
    if "emotions" in s2.get("meta", {}):
        emotions = s2["meta"]["emotions"]
    for i, spec in enumerate(beats):
        n = i + 3
        cart = build(story_id, n, spec, base, emotions)
        (BASE / f"{story_id}_spread_{n:02d}.json").write_text(json.dumps(cart, ensure_ascii=False, indent=2) + "\n")
        count += 1
print("rebuilt", count, "continuation spreads")
