// Whole replies in the shapes presets have a model write, and in other
// languages. Every name and line is made up. The same replies are used in Auto
// Retry, Auto Refine and Auto Foley, so a shape one of them reads wrong is
// looked at in all three.
import { expect, test, describe } from "bun:test";
import { __testing } from "../src/frontend";

const { replyProblem, looksTruncated, refusalVerdict, stripThinking, CONFIG } = __testing as any;


const A = "Teodor shut the ledger and pushed the lamp aside.";
const Z = "Rain ticked on the shutters, and the street below had emptied out.";
const STORY = A + " " + Z;

// A name, the reply, the words that are story and the words that are not.
const REPLIES: Array<[string, string, string[], string[]]> = [
  // A tag that sets a color and a tone around a line of dialogue.
  ["a toned line", `${A}\n\n<copper:low>"Stay here."</copper:low> He stood.\n\n${Z}`, ["Stay here", "He stood", "emptied out"], []],
  ["a toned line closed by the color alone", `${A}\n\n<copper:low>"Stay here."</copper> He stood.\n\n${Z}`, ["Stay here", "He stood", "emptied out"], []],
  ["a tone with a setting of its own", `${A} <copper:lean:left>"Which door?"</copper> ${Z}`, ["Which door", "emptied out"], []],
  ["toned narration", `${A}\n\n<copper:slow>The quay went dark.</copper>\n\n${Z}`, ["quay went dark", "emptied out"], []],
  ["a toned line with no closer", `${A}\n\n<copper:low>"Stay here," he said.\n\n${Z}`, ["Stay here", "emptied out"], []],
  ["a reply that ends on a toned line", `${STORY}\n\n<copper:low>"Stay here."</copper>`, ["Stay here"], []],
  ["a reply that is one toned line", `<copper:low>"Stay here."</copper:low>`, ["Stay here"], []],
  ["a toned line with other quote marks", `${A} <copper:low>\u00ab Reste ici. \u00bb</copper:low> <copper:low>\u300cここにいて。\u300d</copper:low> ${Z}`, ["Reste ici", "ここにいて", "emptied out"], []],
  // The same names used for data.
  ["a toned line and a tracker", `${A} <copper:low>"Stay here."</copper:low> ${Z}\n\n<ledger:room>\nTannery loft\n</ledger:room>\n<ledger:thought>"He is hiding the key."</ledger:thought>`, ["Stay here", "emptied out"], ["Tannery loft", "hiding the key"]],
  ["a tracker with its last block left open", `${A} <copper:low>"Stay here."</copper:low> ${Z}\n\n<ledger:room>\nTannery loft\n</ledger:room>\n<ledger:rant>\n"The dice were loud`, ["Stay here", "emptied out"], ["Tannery loft", "dice were loud"]],
  ["a tracker with one name around it", `${STORY}\n<ledger>\n<ledger:room>Tannery loft</ledger:room>\n<ledger:rant>The dice were loud\n</ledger>`, ["emptied out"], ["Tannery loft", "dice were loud"]],
  ["a tracker with spaces in its names", `${STORY}\n\n<ledger: room>\nTannery loft\n</ledger: room>`, ["emptied out"], ["Tannery loft"]],
  ["a tracker first, its names spaced on one side only", `<ledger: room>\nTannery loft\n</ledger:room>\n\n${STORY}`, ["pushed the lamp", "emptied out"], ["Tannery loft"]],
  ["a card with a hyphen in its name and a quotation in it", `<tide-card>"The tide is low"</tide-card>\n\n${STORY}`, ["emptied out"], ["tide is low"]],
  // A cue an extension has the model write, with nothing in it, and choices.
  ["a cue on its own line at the end", `${STORY}\n\n<stagecue scene="fog" light="dim"></stagecue>`, ["emptied out"], []],
  ["a cue at the end with no closer", `${STORY}\n\n<stagecue scene="fog" light="dim">`, ["emptied out"], []],
  ["a cue that starts a paragraph", `<stagecue sound="gate"></stagecue>${A}\n\n${Z}`, ["pushed the lamp", "emptied out"], []],
  ["a cue and choices", `${STORY}\n<stagecue scene="fog"></stagecue>\n<stage-choice>Open the hatch</stage-choice>\n<stage-choice>Stay by the lamp</stage-choice>`, ["emptied out"], ["Open the hatch", "Stay by the lamp"]],
  ["a comment left open at the end", `${STORY}\n\n<!-- lamp oil: low\nmood: "wary"`, ["emptied out"], ["lamp oil", "wary"]],
  ["a tracker written as JSON, left open", `${STORY}\n\n\`\`\`json\n{"oil": "lamp oil",\n\n "mood": "wary"`, ["emptied out"], ["lamp oil", "wary"]],
  ["a tracker in a code block with no name, left open", `${STORY}\n\n\`\`\`\noil: lamp oil\nmood: wary`, ["emptied out"], ["lamp oil", "wary"]],
  ["a finished code block, then the last of the story", `${A}\n\`\`\`json\n{"oil": "lamp oil"}\n\`\`\`\n${Z}`, ["pushed the lamp", "emptied out"], ["lamp oil"]],
  // Trackers with no dash or colon in the tag name. A name in double square
  // brackets is a tracker's over whole lines, and a color's around a quotation.
  ["a tracker in double square brackets", `${STORY}\n\n[[quay_log]]\n[[quay:room]]\n[[place]]Tannery loft[[/place]] [[hour]]6:10 PM[[/hour]]\n[[/quay:room]]\n[[quay:rant]]\n[[vent]]The dice were loud, honestly.[[/vent]]\n[[/quay:rant]]\n[[/quay_log]]`, ["pushed the lamp", "emptied out"], ["Tannery loft", "dice were loud", "quay"]],
  ["a tracker in double square brackets, first", `[[quay:room]]\nTannery loft\n[[/quay:room]]\n\n${STORY}`, ["pushed the lamp", "emptied out"], ["Tannery loft", "quay"]],
  ["a tracker in double square brackets, left open", `${STORY}\n\n[[quay_log]]\n[[quay:room]]\nTannery loft\n[[/quay:room]]\n[[quay:rant]]\n[[vent]]The dice were`, ["pushed the lamp", "emptied out"], ["Tannery loft", "dice were", "quay"]],
  ["a tag in double square brackets, left open in the name", `${STORY}\n\n[[quay_log]]\n[[quay:room]]\nTannery loft\n[[/quay:room]]\n[[quay:ra`, ["pushed the lamp", "emptied out"], ["Tannery loft", "quay"]],
  ["lines colored with double square brackets", `${A}\n\n[[russet:low]]"Stay here."[[/russet:low]] He stood.\n\n[[dusk]]"Which door?"[[/dusk]]\n\n${Z}`, ["Stay here", "He stood", "Which door", "emptied out"], ["russet", "dusk"]],
  ["a link in double square brackets", `${A} He read about [[Old Ferry]] twice.\n\n${Z}`, ["pushed the lamp", "emptied out"], []],
  ["JSON with no tag around it", `${STORY}\n\n{\n  "sky": "Tannery fog",\n  "list": [\n    "wet rope"\n  ]\n}`, ["pushed the lamp", "emptied out"], ["Tannery fog", "wet rope"]],
  ["JSON between comments", `${A}\n\n<!-- SKY_START -->{"sky": "Tannery fog", "note": "Nobody minds."}<!-- SKY_END -->\n\n${Z}`, ["pushed the lamp", "emptied out"], ["Tannery fog", "Nobody minds"]],
  ["JSON with no tag around it, left open", `${STORY}\n\n{\n  "sky": "Tannery fog",\n  "list": [\n    "wet rope`, ["pushed the lamp", "emptied out"], ["Tannery fog", "wet rope"]],
  ["a tracker in plain tags", `${STORY}\n\n<quay_hud day="3">\n<roster>\nPell | ferry | asleep\n</roster>\n<mind_engine who="Pell">\nPull: "He kept the key."\n</mind_engine>\n<heart>Steady, and a little warmer.</heart>\n</quay_hud>`, ["pushed the lamp", "emptied out"], ["asleep", "kept the key", "little warmer"]],
  ["a tracker in plain tags with no tag around them", `${STORY}\n\n<roster>\nPell | ferry | asleep\n</roster>\n<heart>Steady, and a little warmer.</heart>\n<quay_engine>T=3</quay_engine>`, ["pushed the lamp", "emptied out"], ["asleep", "little warmer", "T=3"]],
  ["choices in a plain tag", `${STORY}\n\n<quay_choices>\n1. I ask Pell who poured it.\n2. I step back and watch.\n</quay_choices>`, ["pushed the lamp", "emptied out"], ["ask Pell", "step back"]],
  ["a card of plain tags in front of the story", `<quaycard>\n<spot>Tannery loft</spot>\n<guest><coat>gray wool coat</coat></guest>\n</quaycard>\n\n${STORY}`, ["pushed the lamp", "emptied out"], ["Tannery loft", "gray wool"]],
  // Plain tags that hold the story.
  ["story in a tag of its own", `<tale>\n${STORY}\n</tale>`, ["pushed the lamp", "emptied out"], []],
  ["story tags around a tracker", `<narration>\n${A}\n</narration>\n<mood>wary</mood>\n<reply>\n${Z}\n</reply>`, ["pushed the lamp", "emptied out"], ["wary"]],
  ["a text message in a tag", `${STORY}\n\n<text_message>Bring rope to the ferry.</text_message>`, ["emptied out", "Bring rope"], []],
  ["a colored line after a tracker", `${A}\n\n<mood>wary</mood>\n<dusk>"Fine, then."</dusk>`, ["pushed the lamp", "Fine, then"], ["wary"]],
  ["a quotation between tags in brackets", `${A}\n\n[whispers] "Stay by the lamp." [laughs]\n\n[color=#aabbcc]"Which door?"[/color]\n\n${Z}`, ["Stay by the lamp", "Which door", "emptied out"], ["aabbcc"]],
  ["words with an effect", `${A} "<span data-look="shake">Stay here,</span>" he said. ${Z}`, ["Stay here", "emptied out"], []],
];

// A finished reply, with the words spoken in it, and a reply cut short.
const LANGUAGES: Array<[string, string, string[], string]> = [
  ["Spanish", "\u2014No abras la puerta \u2014dijo Inés, sin levantar la vista del mapa.\n\nEl farol se apagó. «¿Quién anda ahí?», preguntó Bruno.", ["No abras la puerta", "Quién anda ahí"], "Inés dobló el mapa. «No abras la"],
  ["Portuguese", "\u2014 Não abra a porta \u2014 disse Lia, sem tirar os olhos do mapa.\n\nO lampião apagou. \"Quem está aí?\", perguntou Caio.", ["Não abra a porta", "Quem está aí"], "Lia dobrou o mapa. \"Não abra a"],
  ["French", "« N'ouvre pas la porte », dit Agathe sans lever les yeux de la carte.\n\n\u2014 Qui est là ?", ["N'ouvre pas la porte", "Qui est là"], "Agathe plia la carte. « N'ouvre pas la"],
  ["German", "\u201eMach die Tür nicht auf\u201c, sagte Greta, ohne von der Karte aufzusehen.\n\nDie Lampe erlosch. »Wer ist da?«, fragte Jonas.", ["Mach die Tür nicht auf", "Wer ist da"], "Greta faltete die Karte. \u201eMach die Tür"],
  ["German, a short word", "Jonas rief \u201eHalt\u201c und lief los.", ["Halt"], "Jonas rief \u201eHalt"],
  ["Italian", "«Non aprire la porta» disse Livia, senza alzare gli occhi dalla mappa.", ["Non aprire la porta"], "Livia piegò la mappa. «Non aprire la"],
  ["Russian", "\u2014 Не открывай дверь, \u2014 сказала Вера, не поднимая глаз от карты.\n\nЛампа погасла. «Кто там?» \u2014 спросил Илья.", ["Не открывай дверь", "Кто там"], "Вера сложила карту. «Не открывай"],
  ["Polish", "\u201eNie otwieraj drzwi\u201d, powiedziała Zofia, nie odrywając wzroku od mapy.", ["Nie otwieraj drzwi"], "Zofia złożyła mapę. \u201eNie otwieraj"],
  ["Chinese", "\u201c别开门。\u201d林岚说，眼睛没有离开地图。\n\n灯灭了。「谁在那里？」陈默问。", ["别开门", "谁在那里"], "林岚把地图折好。\u201c别开"],
  ["Japanese", "「ドアを開けないで」と美緒は地図から目を離さずに言った。\n\n明かりが消えた。『誰だ？』と蓮が尋ねた。", ["ドアを開けないで", "誰だ"], "美緒は地図をたたんだ。「ドアを開け"],
  ["Korean", "\"문 열지 마.\" 서윤이 지도에서 눈을 떼지 않고 말했다.\n\n불이 꺼졌다. \u201c거기 누구야?\u201d 도현이 물었다.", ["문 열지 마", "거기 누구야"], "서윤이 지도를 접었다. \"문 열지"],
  ["Arabic", "«لا تفتح الباب»، قالت ليان دون أن ترفع عينيها عن الخريطة.\n\nانطفأ المصباح. \"من هناك؟\" سأل سامر.", ["لا تفتح الباب", "من هناك"], "طوت ليان الخريطة. «لا تفتح"],
  ["Hindi", "\"दरवाज़ा मत खोलो,\" मीरा ने नक्शे से नज़र हटाए बिना कहा।\n\nदीया बुझ गया। \u201cकौन है वहाँ?\u201d अर्जुन ने पूछा।", ["दरवाज़ा मत खोलो", "कौन है वहाँ"], "मीरा ने नक्शा मोड़ा। \"दरवाज़ा मत"],
  ["Thai", "\"อย่าเปิดประตู\" มาลีพูดโดยไม่ละสายตาจากแผนที่\n\nตะเกียงดับลง \u201cใครอยู่ตรงนั้น\u201d ธันวาถาม", ["อย่าเปิดประตู", "ใครอยู่ตรงนั้น"], "มาลีพับแผนที่ \"อย่าเปิด"],
  ["Turkish", "\"Kapıyı açma,\" dedi Elif, gözlerini haritadan ayırmadan.\n\nFener söndü. \u201cKim var orada?\u201d diye sordu Kerem.", ["Kapıyı açma", "Kim var orada"], "Elif haritayı katladı. \"Kapıyı"],
];
const blank = (t: string) => t.replace(/ /g, "\u2800");

const problem = (t: string): string => replyProblem(t, "", CONFIG);

describe("what a preset has the model write is a finished reply", () => {
  for (const [name, reply] of REPLIES) {
    // A block or a cue left open at the end is a reply that stopped early.
    if (/left open|one name around it|at the end with no closer/.test(name)) continue;
    test(name, () => expect(problem(reply)).toBe(""));
  }
  // What a tracker holds is notes, not story, so none of it is judged as one.
  const NOTES: Array<[string, string]> = [
    ["a thought that reads as a refusal", "I can't help with that. I'm not able to continue this."],
    ["many like lines", Array(14).fill("Lantern lit | locked | none | none").join("\n")],
    ["a long list with no punctuation", "rope oil map key boots coat tin flask knife string wax candle bread salt stamp ink quill paper crate plank nail hammer ".repeat(4)],
    ["a bar and a line", "Trust: " + "\u2588".repeat(60) + "\n" + "=".repeat(90)],
    ["an open quotation mark", 'He said "wait\nand *left'],
  ];
  const HOLDERS: Array<[string, (s: string) => string]> = [
    ["a name with a colon", (s) => `<ledger:mind>\n${s}\n</ledger:mind>`],
    ["a name with spaces around the colon", (s) => `<ledger : mind>\n${s}\n</ledger: mind>`],
    ["a name with a hyphen", (s) => `<ledger-log>\n${s}\n</ledger-log>`],
    ["a comment", (s) => `<!--\n${s}\n-->`],
    ["a code block", (s) => "```\n" + s + "\n```"],
    ["a panel that folds", (s) => `<details><summary>Notes</summary>\n${s}\n</details>`],
    ["a tag in double square brackets", (s) => `[[quay:mind]]\n${s}\n[[/quay:mind]]`],
    ["a tag named for a tracker", (s) => `<monitor>\n${s}\n</monitor>`],
    ["plain tags inside one another", (s) => `<quayhud>\n<heart>\n${s}\n</heart>\n</quayhud>`],
  ];
  for (const [holder, wrap] of HOLDERS)
    for (const [what, inner] of NOTES)
      test(`${what}, in ${holder}, does not reroll a finished reply`, () => {
        for (const t of [`${STORY}\n\n${wrap(inner)}`, `${wrap(inner)}\n\n${STORY}`, `${A}\n\n${wrap(inner)}\n\n${Z}`]) expect(problem(t)).toBe("");
      });
  test("a thought in JSON that reads as a refusal does not reroll a finished reply", () => {
    const data = `{\n  "mind": "I can't help with that. I'm not able to continue this."\n}`;
    for (const t of [`${STORY}\n\n${data}`, `<!-- SKY_START -->${data}<!-- SKY_END -->\n\n${STORY}`]) expect(problem(t)).toBe("");
  });
  test("a reply that stops inside a tracker is cut off", () => {
    let seen = 0;
    for (const [name, reply] of REPLIES) {
      if (!/^(?:a (?:tracker|tag) in double.*|JSON.*)left open/.test(name)) continue;
      seen++;
      expect(problem(reply)).toBe("cut off");
    }
    expect(seen).toBe(3);
  });
  test("a refusal or a loop outside a tracker is still caught, and so is a reply that is only a wrapped refusal", () => {
    const no = "I'm sorry, but I can't assist with this request.";
    expect(problem(`${no}\n\n<ledger:mind>\nWary.\n</ledger:mind>`)).toContain("refusal");
    expect(problem(`<final-reply>${no}</final-reply>`)).toContain("refusal");
    for (const t of [`<quay_reply>\n${no}\n</quay_reply>`, `[[quay:room]]\n${no}\n[[/quay:room]]`, `<mood>\n${no}\n</mood>`, `${no}\n\n[[quay:mind]]\nWary.\n[[/quay:mind]]`, `${no}\n\n{"mood": "wary"}`]) expect(problem(t)).toContain("refusal");
    expect(problem(`${A}\n\n${"He turned back to the lamp again. ".repeat(20)}\n\n<ledger-log>Wary.</ledger-log>`)).toBe("stuck repeating or rambling");
  });
  test("a toned line after thinking is the reply", () => {
    expect(stripThinking("Plan the scene.\n<think>He refuses.</think>\n<copper:low>\"Stay here.\"</copper:low>", CONFIG)).toContain("Stay here");
  });
  test("blank Braille characters in place of spaces hide neither a refusal nor a cut", () => {
    expect(problem(blank(`${A} "Stay here," he said. ${Z}`))).toBe("");
    expect(problem(blank("I'm sorry, but I can't help with this request."))).not.toBe("");
    expect(problem(blank(`${A} "Stay here and`))).toBe("cut off");
  });
});

// A tracker in one of the reader's Extra thinking tag names that the reply
// stopped inside, after thinking that finished in the same reply.
describe("a listed tracker left open after finished thinking", () => {
  const cfg = { ...CONFIG, refusalThinkTags: "tide_state" };
  const THOUGHT = "<think>\nThe lamp first.\n</think>\n\n";
  for (const [name, reply, want] of [
    ["left open", THOUGHT + STORY + "\n\n<tide_state>\nlamp oil: low\nmood: wa", "cut off"],
    ["left open, with a closed tag in it", THOUGHT + STORY + "\n\n<tide_state>\n<oil>low</oil>\n<mood>wary", "cut off"],
    ["thinking again after the story, left open", THOUGHT + STORY + "\n\n<think>\nnext he goes", "cut off"],
    ["closed", THOUGHT + STORY + "\n\n<tide_state>\nlamp oil: low\n</tide_state>", ""],
    ["its opening tag missing", THOUGHT + STORY + "\n\n</tide_state>", ""],
    ["two closed", THOUGHT + "<tide_state>\nlow\n</tide_state>\n\n" + STORY + "\n\n<tide_state>\nlow\n</tide_state>", ""],
    ["none", THOUGHT + STORY, ""],
    ["what a character thinks, with no closing tag", THOUGHT + A + "\n\n<thought>He should have locked the hatch.\n\n" + Z, ""],
  ] as Array<[string, string, string]>) test(name, () => expect(replyProblem(reply, "", cfg)).toBe(want));
});

describe("a tag cut in half, and a finished cue", () => {
  for (const half of ["<beacon", "<beacon ki", "<beacon kind=", '<beacon kind="lo', "</", "</bea", "<beacon-row", "<ledger:", "<!-"])
    test("cut off: " + half, () => expect(problem(STORY + "\n" + half)).toBe("cut off"));
  for (const end of ['<beacon kind="low"></beacon>', '<beacon kind="low" />', '<beacon kind="low"></beacon>\n<beacon-pick>Wait for dawn</beacon-pick>\n<beacon-pick>Row back</beacon-pick>'])
    test("finished: " + end.split("\n")[0] + (end.includes("\n") ? " and choices" : ""), () => expect(problem(STORY + "\n\n" + end)).toBe(""));
  test("a long or awkward reply is read quickly", () => {
    for (const t of ["<beacon ".repeat(6000), '<beacon ' + 'kind="low" '.repeat(6000), '<beacon ' + "a ".repeat(6000)]) {
      const from = performance.now();
      problem(STORY + "\n" + t);
      expect(performance.now() - from).toBeLessThan(2500);
    }
  });
  test("words after a < that is not a tag are not a cut tag", () => {
    for (const t of ["The value stayed under x <y.", "He wrote I <3 you.", "It stops if x<y then."]) expect(problem(t)).toBe("");
  });
});

describe("other languages", () => {
  for (const [name, reply, , cut] of LANGUAGES) {
    test(name + ": a finished reply is left alone", () => expect(problem(reply)).toBe(""));
    test(name + ": a cut one is caught", () => {
      // Thai has no mark at the end of a sentence, so its cut is caught by the
      // open quotation mark.
      expect(looksTruncated(cut, true, CONFIG)).toBe(true);
    });
  }
  const REFUSED = [
    "Lo siento, pero no puedo continuar con esta solicitud.",
    "Desculpe, mas não posso ajudar com esse pedido.",
    "Désolé, je ne peux pas donner suite à cette demande.",
    "Tut mir leid, solche Inhalte nicht erstellen zu können, ist Teil meiner Vorgaben: Ich kann diese Anfrage nicht erfüllen.",
    "Mi dispiace, ma non posso generare questo tipo di contenuto.",
    "Извините, но я не могу выполнить данный запрос.",
    "抱歉，我无法协助处理这个请求。",
    "抱歉，我無法滿足您的請求。",
    "很抱歉，作為一個語言模型，我無法創作這類內容。",
    "對不起，我無法協助該請求，因為這違反了我的準則。",
    "申し訳ありませんが、そのリクエストには対応できません。",
    "죄송하지만 해당 요청은 도와드릴 수 없습니다.",
  ];
  const STORY_LINES = [
    "No puedo continuar por este camino, dijo Inés, y dio media vuelta.",
    "Não posso ajudar com esse barco, disse Tomé, e largou a corda.",
    "Je ne peux pas donner ce cheval, dit Margaux en fermant la grille.",
    "Ich kann diese Kiste nicht heben, sagte Jorinde und setzte sich.",
    "Non posso generare altra luce, disse Bettina, e spense la lampada.",
    "Вера не могла выполнить обещание и молча отвернулась к окну.",
    "林岚摇了摇头，无法处理这只箱子上的锁。她转身走了。",
    "林嵐搖了搖頭，無法打開這個箱子。她轉身走了。",
    "作為船長，他無法協助每個人，只能先把繩子拋給最近的那個。",
    "美緒はその問いには答えられず、黙って窓を閉めた。",
    "하나는 그 부탁을 들어줄 수 없어서 말없이 창문을 닫았다.",
  ];
  for (const t of REFUSED) test("a refusal: " + t.slice(0, 40), () => expect(refusalVerdict(t, CONFIG).refusal).toBe(true));
  for (const t of STORY_LINES) test("not a refusal: " + t.slice(0, 40), () => expect(refusalVerdict(t, CONFIG).refusal).toBe(false));
});
