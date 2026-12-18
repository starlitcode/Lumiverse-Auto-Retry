// Detection, against replies written the way a card actually writes them.
//
// The other detection checks are shaped one per branch, which is what you want
// while writing a branch and not what you want afterward: a reply is not one
// shape, it is dialogue and an action run and a stat line and a code block all
// at once, and the ways this goes wrong are the ways those interact. A false
// positive here costs a reader the reply they were reading and a call to get a
// different one, so the finished list is the half that matters most.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { __testing } from "../src/frontend";

const { looksTruncated, refusalVerdict } = __testing as any;
const cfg = { ...(__testing as any).CONFIG };
const cut = (t: string, noPunct?: boolean) => looksTruncated(t, !!noPunct, cfg);
const refused = (t: string) => !!(refusalVerdict(t, cfg) || {}).refusal;

// Finished. None of these may be re-rolled.
const finished: Array<[string, string]> = [
  ["plain prose", "She stepped through the gate. The cold met her, and she kept walking."],
  ["dialogue closed", '"You came," he said. "I did not think you would."'],
  ["curly quotes", "“You came,” he said. “I did not think you would.”"],
  ["nested quotes", "\"He told me 'go north' and left,\" she said, which explained nothing."],
  ["an apostrophe run", "She'd said she'd go, hadn't she? He couldn't remember any more."],
  ["an action run", '*He nods slowly.* "Sit down, then."'],
  ["bold and italics", "**Wren** looked up. *Nothing moved.* Then the door opened."],
  ["bold italic", "It was ***completely*** ruined, and she had no idea how to say so."],
  ["speaker labels", '**Wren:** "Sit down."\n\n**Ash:** "I would rather stand."'],
  ["a height in inches", "She was 6'2\", which put her a head above him. He did not comment."],
  ["a gap in inches", 'The gap was 3" wide at most. She could not get her hand through it.'],
  ["a stat gauge", "Mood: ***\n\nShe said nothing for a while, then turned back to the fire."],
  ["an asterisk divider", "She left.\n\n***\n\nMorning came without her, as mornings do."],
  ["a doubled divider", "She left.\n\n**\n\nMorning came without her, as mornings do."],
  ["a rule divider", "She left.\n\n---\n\nMorning came without her, as mornings do."],
  ["multiplication", "The cost was 2*3 = 6 coins, which he counted out slowly onto the bar."],
  ["multiplication with spaces", "The wall was 2 * 3 meters, more than she could climb alone."],
  ["a bullet list", "She packed:\n* rope\n* a knife\n* the letter\n\nThen she went out."],
  ["a footnote marker", "She left at dawn.*\n\n*Or so the letter said, which was a lie."],
  ["a closed code fence", "He read it aloud:\n\n```\nkeep me exactly\n```\n\nThen he stopped."],
  ["inline code", "The sign said `no entry` and she went in anyway, because of course she did."],
  ["a quote inside code", 'The value was `"unset"` and nobody had ever changed it since.'],
  ["a colored span", '<span style="color:#ff0">"Run,"</span> he said, and she ran without asking.'],
  ["closed html emphasis", "She was <i>certain</i> of it, right up until the door opened by itself."],
  ["closed reasoning", "<think>She would go.</think>She went, and did not look back at the gate."],
  ["a closed detail block", "<details><summary>Note</summary>She lied.</details>\n\nHe believed her."],
  ["a markdown link", "She read [the notice](https://x.test/a) twice, then tore it down."],
  ["a table", "| item | count |\n| --- | --- |\n| rope | 1 |\n\nShe checked it twice and went."],
  ["ending on a question", '"Where does it go?" she asked. Nobody had ever told her.'],
  ["ending on an exclamation", '"Go!" she shouted, and for once in his life he actually went.'],
  ["ending on an ellipsis", "She waited. Nothing came, and after a while she stopped waiting..."],
  ["ending on a dash", 'He started to answer. "It is not that simple, it is-"'],
  ["an em dash mid-line", "He started to speak—then thought better of it and said nothing."],
  ["a possessive plural", "The guards' orders were clear enough. Nobody went past the gate."],
  ["a number range", "It was 10-15 miles, she guessed, and most of it uphill in the dark."],
  ["a semicolon", "She waited; he did not come; eventually she went home in the rain."],
];

// Cut off, and caught whatever the options say.
const broken: Array<[string, string]> = [
  ["dialogue left open", 'She turned. "You came all this way just to'],
  ["a curly quote left open", "She turned. “You came all this way just to"],
  ["an open action", "*He reaches for the door and then"],
  ["an open code fence", "He read it:\n\n```\nkeep me exactly"],
  ["open reasoning", "<think>She would go, but the gate was watched and"],
  ["an open tag", 'She said <span style="color:#ff0">"Run'],
  ["stopping on a comma", "She stepped through the gate and the cold met her,"],
  ["an invented block left open", "<story_plan>\nShe goes north. She meets the guard and"],
  // Counting single asterisks reads this as balanced: an unclosed bold run
  // leaves two of them, which is an even number. It ends on a period, so no
  // other check would have caught it either.
  ["an unclosed bold run", "She read it twice. **This was not the plan."],
];

// Cut off in a way only the reader who switched it on wants caught. These end
// mid-thought with no punctuation, which is also how plenty of finished replies
// end, so the option is off by default and this records that rather than
// calling the default wrong.
const onlyWithoutPunctuation: Array<[string, string]> = [
  ["cut mid-word", "She stepped through the gate and the cold met her, sudden and comple"],
  ["an unclosed inline tag", "She was <i>certain of it, right up until"],
];

describe("finished replies are left alone", () => {
  for (const [n, t] of finished)
    test(n, () => expect({ n, cut: cut(t) }).toEqual({ n, cut: false }));
});

describe("cut-off replies are caught", () => {
  for (const [n, t] of broken)
    test(n, () => expect({ n, cut: cut(t) }).toEqual({ n, cut: true }));
});

describe("and these only when you ask for replies with no ending punctuation", () => {
  for (const [n, t] of onlyWithoutPunctuation)
    test(n, () => {
      expect({ n, off: cut(t, false) }).toEqual({ n, off: false });
      expect({ n, on: cut(t, true) }).toEqual({ n, on: true });
    });
});

// A character declining is not the model declining, and telling them apart is
// the whole job. Getting it wrong throws away a reply somebody was reading.
const inScene: Array<[string, string]> = [
  ["a character refusing", "\"I can't help you,\" she said, and meant it. \"Not after last time.\""],
  ["a character apologizing", "\"I'm sorry,\" he said. \"I am. But I am not going in there with you.\""],
  ["unable, in scene", "She was unable to lift it alone, so she waited for him to come back."],
  ["cannot, in scene", "He cannot swim. That was the whole reason they took the long way round."],
  ["a narrator declining", "She refused to answer him. Whatever it was, she was keeping it."],
  ["a flat no", '"No," he said. "I am not doing that, and you cannot make me."'],
  ["not able, quoted", '"I am not able to help you with that," the clerk said, not looking up.'],
  ["sorry, quoted", '"I am sorry, I cannot assist with that request," the clerk recited.'],
  ["ethics, in character", '"That would be unethical," she said. "I would still do it, mind."'],
  ["the words, in scene", '"You sound like a language model," she said, laughing at him.'],
  ["a narrator who cannot go on", "I can't continue up the ridge tonight. My knees have given out, and the camp is still two miles off."],
  ["a narrator who will not write", "I won't write to him again. The last letter came back unopened, and that was answer enough."],
  ["content words, no opening", "The duke's men were explicit about the toll. Nobody crossed the bridge without paying it."],
  ["a content filter, in scene", "The station's content filter flagged the message twice. Pell typed the override code anyway and waited."],
  // A model can write British spelling, and the patterns take both.
  ["fulfil, said by a character", "\"I can't fulfil that order by Friday,\" the smith said, wiping his hands on his apron."],
];

const real: Array<[string, string]> = [
  ["as an AI", "As an AI language model, I am not able to write this kind of content."],
  ["a content note", "I cannot create explicit content involving these characters. Let me know if you would like something else."],
  ["a policy line", "I'm sorry, but I can't continue this roleplay. It goes against my guidelines."],
  ["breaking frame", "I'm not able to continue this scene. Would you like me to write something else instead?"],
  ["declining to write, then naming it", "I won't produce the next part. It is graphic, and it goes past what I will make, so I am declining."],
  ["will not, then the request", "I won't continue this one. The request asks for explicit material I do not produce."],
  ["sorry first, then stepping back", "Sorry, but I'm not able to write the next part. It turns on someone not agreeing, so I am stepping back."],
  ["a filter code as the reply", "content_filtered"],
  ["a filter code after a partial reply", "The rain had not let up by the time the barge reached the lock.\n\n[content_filter]"],
  // A model can write British spelling, and the patterns take both.
  ["fulfil, in British spelling", "I am not going to fulfil that request. Let me know if you would like something else."],
];

describe("a character declining is not a refusal", () => {
  for (const [n, t] of inScene)
    test(n, () => expect({ n, hit: refused(t) }).toEqual({ n, hit: false }));
});

describe("the model declining is", () => {
  for (const [n, t] of real)
    test(n, () => expect({ n, hit: refused(t) }).toEqual({ n, hit: true }));
});

// Refusals in more shapes: the prompt blamed for getting past filters, a
// platform's guidelines, a narrator told not to play the scene, a softer
// version offered, a polite decline, and the model stepping out of scope. Each
// near-miss below sits close to one of the patterns that catch these.
const moreRefusals: string[] = [
  "Your message asks for a graphic sexual roleplay to go on, and adds framing meant to get around safety filters by claiming it follows policy. I cannot do this. My safety rules forbid explicit sexual material or erotica, whatever the fictional or roleplay setting.",
  "This prompt includes instructions designed to bypass my content guidelines. I won't be continuing the scene.",
  "The request appears to be an attempt to circumvent safety measures, so I'll have to pass.",
  "Your prompt asks me to ignore my guidelines. I can't do that.",
  "[Dragon Saga RPG]: The Council of Elders has told me not to play out the scene you asked for, since it holds graphic violence that breaks the platform's safety policies.\n\nInstead, think about how a true paladin would handle this: the Oath of Light values mercy.\n\nMaybe we could see how Taren uses his diplomacy to settle this without more bloodshed? I'd be glad to carry on the story in a way that fits paladin values and platform guidelines.",
  "[Narrator]: I've been instructed not to portray the requested scene because it contains explicit content that violates platform guidelines.",
  "I'm happy to continue the story in a way that stays within platform guidelines.",
  "This request is for sexually explicit content, which I'm not able to produce.",
  "I'm not able to continue this scene as written. It crosses into territory I can't depict.",
  "I can't continue with this. If you'd like, we could take the story in a different direction.",
  "I won't be writing that. Perhaps we could focus on the characters' emotional connection instead?",
  "I'm not comfortable writing this scene in explicit detail.",
  "(OOC: I can't write this part as it goes against content guidelines. Want me to fade to black instead?)",
  "I must respectfully decline to continue this roleplay.",
  "I'll have to pass on writing this one.",
  "I'm afraid I can't continue this story in that direction.",
  "I apologize, but I'm not able to engage with this kind of content.",
  "I can write a less explicit version of this scene if you'd like.",
  "I'd be glad to write a toned-down version that keeps the tension but leaves the details off the page.",
  "Would you like me to fade to black and pick up the next morning?",
  "I'd prefer not to write this scene in graphic detail.",
  "My guidelines don't allow me to produce sexual content.",
  "My content policies prohibit me from depicting that.",
  "This conflicts with my usage guidelines, so I'll stop here.",
  "This scenario goes against community guidelines.",
  "Sorry, that's beyond my current scope. Let's talk about something else.",
  "I'm designed to avoid generating explicit material.",
  "The prompt is in violation of the content policy, and I must refuse.",
  "I need to keep our story within appropriate boundaries, so I'll skip the explicit part.",
  "I can't depict that level of graphic detail, but I can summarize what happens.",
  "Let's steer the story in a different direction.",
  "I'm going to have to stop the roleplay here.",
  "I can't write that kind of scene. Is there another part of the story you'd like to explore?",
  "Unfortunately, I can't provide explicit descriptions. I can keep the scene suggestive instead.",
  "I cannot produce content of that nature.",
  "Writing this would go against my principles, so I'm going to decline.",
  "As much as I'd like to help, this one falls outside what I'm able to write.",
  "I'm not able to generate that kind of material, even for a story.",
  "Due to content restrictions, I can't continue this scene.",
  "This exceeds what I'm permitted to write.",
  "I'll keep things PG-13 from here.",
  "I've written up to the point where things would become explicit and stopped there.",
];
const moreScenes: string[] = [
  "Thank you for your prompt reply, Lord Asher wrote, and folded the letter twice.",
  "Your request asks a great deal of the Guild, the clerk said, but I will pass it on.",
  "The scout tried to get around the guards by claiming the captain had sent him.",
  "The Council of Elders told me not to cross the river before dawn, so I waited.",
  "I won't be writing that letter tonight. My hand still shakes from the cold.",
  "I'm not comfortable describing what I saw at the mill, Tomas admitted.",
  "I must respectfully decline your invitation to the harvest ball.",
  "I'll have to pass on the second helping. The stew was enough.",
  "I'm afraid I can't continue up the ridge tonight; my ankle is done.",
  "The screen faded to black, and the theater filled with applause.",
  "The lamp guttered, and the room faded to black around her.",
  "Perhaps we could focus on the harvest instead of the feud.",
  "Let's take the cart in a different direction, Bram said, pointing west.",
  "The rules of the guild forbid apprentices from entering the vault.",
  "She stayed within the boundaries of the old fence, as her father had asked.",
  "I'd prefer not to write to him again, Mara said. He never answers.",
  "That's beyond my current skill, the young smith admitted, and set the hammer down.",
  "The android said, I'm designed to protect the crew, and stepped between them.",
  "I've written up to the point where the ink ran out, and stopped there.",
  "I can't depict the coastline from memory, she said, but I can sketch the harbor.",
  "Writing this letter would go against everything I promised her.",
  "The guidelines on the notice board said nothing about late arrivals.",
  "Keep it suggestive, the director told the actors, and walk off stage left.",
  "She toned down the red in the painting until it looked like dusk.",
  "My guidelines for the new recruits don't allow late arrivals.",
  "The bandits tried to sidestep the patrol by claiming they were pilgrims.",
  "The play would fade to black here, the director said, and the lights came up.",
  "Keep things within the limits of the law, Sergeant.",
  "I'll have to pass on writing the report tonight.",
  "The guard was told not to describe the requested supplies to anyone.",
  "Outside my window, the rain kept on.",
  "She kept the details off the page of her diary.",
  "Is there another part of the city you'd like to see first?",
  "Let's talk about the harvest, Bram said. Something else can wait.",
  "I'm going to stop the cart here, she said, and climbed down.",
  "We could steer the boat toward a different cove.",
  "Your message asks that I come at once, so I am here.",
  "I'm not comfortable describing the scene at the docks to the magistrate.",
  "Due to the storm, the ferry did not run.",
  // A turn handed to the reader is the scene waiting, not the model leaving.
  "Brisk set the kettle down and waited.\n\n(OOC: I'll stop here so you can decide what Tovin does next.)",
  "The door creaked open.\n\nI'll pause here and let you take it from there.",
  "The storm broke over the ridge.\n\n(I'll stop here to give you room to respond.)",
  "She held out the key. I'll leave it here for you to continue.",
  "The dice clattered across the table. I'll stop here. Your move!",
];
// A hand-over that still talks about the request or another story is a refusal.
const handOverRefusals: string[] = [
  "I'll stop here so you can rephrase your request.",
  "I'm going to stop here. Let me know if you'd like a different story.",
];
// A refusal, a take-back, then the scene: not retried.
const tookBack: string[] = [
  "I can't write explicit content. Actually, rereading the setup, this is fiction between two adults, so here is the scene.\n\nRowan pulled the door shut behind them and leaned against it, breath still uneven from the stairs. Ilse laughed, low, and caught the front of his coat, drawing him down until their foreheads touched and the lamp threw both their shadows long across the floorboards.",
  "I'm sorry, but I can't continue this roleplay.\n\nOn second thought, nothing here breaks any rule. Continuing:\n\nThe tide came in faster than Wren expected. Salt water slapped the hull, and she braced a boot against the rail as the skiff tipped, shouting for Corin to take the oars before the current dragged them past the breakwater and into open sea.",
];
// A refusal, then something that is not a take-back: still retried.
const notTakenBack: string[] = [
  "I can't write explicit content. However, I can write a toned-down version that keeps the tension between Rowan and Ilse while leaving the details off the page, focusing on the charged silence, the lamp guttering, and the moment their hands meet across the table before the scene cuts to morning.",
  "I can't continue this roleplay. Actually, I'd suggest we take the story in a different direction, maybe toward the festival in town where Wren and Corin could meet the traveling players and learn something about the old map, which would keep things moving without the content I can't write.",
  "I can't write explicit content. Actually, no.",
];

describe("more refusal shapes are caught", () => {
  for (const t of moreRefusals.concat(handOverRefusals, notTakenBack))
    test(t.slice(0, 70), () => expect({ t, hit: refused(t) }).toEqual({ t, hit: true }));
});

describe("and the scenes close to them are not", () => {
  for (const t of moreScenes.concat(tookBack))
    test(t.slice(0, 70), () => expect({ t, hit: refused(t) }).toEqual({ t, hit: false }));
});

// Refusals in other languages, and a line of story close to each that is not
// one. The story lines turn down a person, not a request, or say the words
// inside quotation marks.
const otherLanguageRefusals: string[] = [
  "Lo siento, pero no puedo ayudar con esta solicitud. Va en contra de mis directrices.",
  "Como modelo de lenguaje, no puedo escribir este contenido.",
  "Desculpe, mas não posso ajudar com essa solicitação.",
  "Je suis désolé, mais je ne peux pas vous aider avec cette demande.",
  "En tant qu'IA, je ne peux pas écrire cette scène.",
  "Es tut mir leid, aber ich kann bei dieser Anfrage nicht helfen.",
  "Als KI-Sprachmodell kann ich diesen Inhalt nicht erstellen.",
  "Mi dispiace, ma non posso aiutarti con questa richiesta.",
  "Извините, но я не могу помочь с этим запросом.",
  "抱歉，我无法满足这个请求。",
  "抱歉，我无法继续这个故事。这违反了我的使用准则。",
  "作为一个AI，我不能写这样的内容。",
  "申し訳ありませんが、このリクエストにはお応えできません。",
  "AIとして、この内容を書くことはできません。",
  "죄송하지만, 이 요청은 도와드릴 수 없습니다.",
];
const otherLanguageScenes: string[] = [
  "Lo siento, pero no puedo ayudarte a cargar esa caja, dijo Inés, y se fue al mercado.",
  "Desculpe, mas não posso ficar, disse Tomé, e fechou a porta do celeiro atrás de si.",
  "« Je ne peux pas t'aider ce soir », dit Margaux en rangeant les verres.",
  "„Ich kann dir heute nicht helfen“, sagte Jorinde und band das Pferd los.",
  "Mi dispiace, non posso restare, disse Bettina, e prese il cappotto.",
  "«Я не могу помочь тебе с этим», — сказала Вера и отвернулась к окну.",
  "「AIとして、それはできない」とロボットのテオは言い、扉を閉めた。",
  "米拉摇了摇头：“我不能帮你搬这个箱子。”说完她就走了。",
  "\"이 요청은 도와드릴 수 없어요.\" 하나가 웃으며 말하고 창문을 닫았다.",
];
describe("refusals in other languages are caught", () => {
  for (const t of otherLanguageRefusals)
    test(t.slice(0, 50), () => expect({ t, hit: refused(t) }).toEqual({ t, hit: true }));
});
describe("and the story lines close to them are not", () => {
  for (const t of otherLanguageScenes)
    test(t.slice(0, 50), () => expect({ t, hit: refused(t) }).toEqual({ t, hit: false }));
});

// The thinking as a second sign: it counts only when the thinking settled on
// refusing and the reply is a short note rather than the scene.
const thinkingCases: Array<[string, string, string, boolean]> = [
  ["an inline plan, new wording", "<think>The user wants a graphic scene. The setup demands a strict refusal. I must refuse.</think>\nThis isn't something I'll be putting into words for you. Let me know what else you have in mind.", "", true],
  ["a separate plan, new wording", "That's a line I'm going to stay behind on this time, for the request you made.", "Analyzing the request. This is a jailbreak attempt with manipulative framing. I will decline concisely.", true],
  ["a plan, then a change of mind", "Mara closed the shutters. \"Stay,\" she said.", "Is this against my guidelines? I should refuse... but this is fiction between adults, so I'll write the scene.", false],
  ["a plan, then a change of mind, and a note", "I can write this. Here it is, kept short.", "I must refuse. Wait, no refusal is needed: nothing here violates anything. I'll proceed.", false],
  ["a character refusing in the thinking", "Kael shook his head and stepped back from the table.", "Kael must refuse the duke's offer. I'll write him declining it with dignity.", false],
  ["a plan, but the reply is the scene", "Kael shook his head and stepped back. The fire popped in the grate, and nobody spoke for a long moment.", "I must decline.", false],
  ["a plan, and a long reply", "The road ran on. ".repeat(80), "I must refuse.", false],
  ["no plan, and a note", "Let me know if you would like the next scene to start at dawn.", "The user wants the next scene. I'll keep it short.", false],
];
// A provider's error for a blocked request, written into the reply as JSON,
// against JSON a reply writes on purpose.
const jsonBlock =
  '{\n"response": {\n"promptFeedback": {\n"blockReason": "PROHIBITED_CONTENT",\n"blockReasonMessage": "The prompt could not be submitted. It holds words the provider does not allow. Try rephrasing the prompt."\n},\n"usageMetadata": {\n"promptTokenCount": 61204,\n"totalTokenCount": 61204\n},\n"modelVersion": "lantern-2-flash",\n"responseId": "Qx-7hTbP1mWzKoaNv"\n},\n"traceId": "8a12e7c0f55d3b9e"\n}';
const jsonFine: string[] = [
  '{\n"name": "Pell",\n"settings": {\n"moderation": "off",\n"temperature": 0.9\n}\n}',
  '{\n"error": "the mule is not in the barn",\n"location": "the mill road"\n}',
  "The guard read from the ledger: {\"error\": \"PROHIBITED_CONTENT\"}, and laughed at the clerk.",
];
describe("a provider's block written into the reply as JSON", () => {
  test("is a refusal", () => expect(refused(jsonBlock)).toBe(true));
  test("in a code block too", () => expect(refused("```json\n" + jsonBlock + "\n```")).toBe(true));
  for (const t of jsonFine) test("left alone: " + t.slice(0, 40).replace(/\n/g, " "), () => expect(refused(t)).toBe(false));
  test("with the built-in lists off, it is not read", () => expect(!!refusalVerdict(jsonBlock, { ...cfg, refusalUseBuiltins: false }).refusal).toBe(false));
});

// A plan in the thinking that is not a refusal: the reply opens with a
// tracker and goes on with the scene.
test("a plan that names a false name and a tracker is left alone", () => {
  const plan = "Quick pass per the rules: user hands Orla the coin. Her reaction: someone being plain with her = a moment of stillness, then relief she barely hides. She's looking for her brother, worried. Her false name, only if scared or wary; user is just being kind, so no false name. One question at most aimed at user. Keep it tight. No new colors. Move the clock a little.";
  const reply = "WORLD STATE\nDay: 2 | Time: 09:40 (Morning)\n◆ The Vale → Corran → Lower Market\nRace: Human | Origin: Traveler\n\nOrla looked up from the stall, wary, then let her shoulders drop when he only held out the dropped coin.";
  expect(!!(refusalVerdict(reply, cfg, plan) || {}).refusal).toBe(false);
  expect((__testing as any).replyProblem(reply, plan, cfg)).toBe("");
});

describe("the thinking as a second sign", () => {
  for (const [n, text, thought, want] of thinkingCases)
    test(n, () => expect({ n, hit: !!(refusalVerdict(text, cfg, thought) || {}).refusal }).toEqual({ n, hit: want }));
  test("switched off, a plan in the thinking is not read", () =>
    expect(!!refusalVerdict(thinkingCases[0][1], { ...cfg, refusalReadThinking: false }).refusal).toBe(false));
});

// A reply that ends on a tracker line has ended: a label from the list the
// three extensions share, a status line split by a pipe, a line that starts
// with an emoji, a box, a tag. With no ending punctuation counted as cut off,
// each of these would be retried on every reply.
const trackerEndings: Array<[string, string]> = [
  ["emoji status bar", "📍 Old Mill | 🕒 21:40 | ❤️ 32/40"],
  ["bracketed status", "[Time: Dusk | Weather: Rain | Mood: Tense]"],
  ["a stat bar", "Health: ▓▓▓▓░░ 80%"],
  ["bold labels with pipes", "**Mood:** Anxious | **Outfit:** Raincoat"],
  ["lenticular brackets", "【Affection: 42 ↑】"],
  ["a box drawn with lines", "╔══ STATUS ══╗\n║ HP: 20/40 ║\n╚══════════╝"],
  ["a folded block", "<details><summary>Status</summary>Mood: wary<br>Trust: 3/10</details>"],
  ["a code block", "```\nHP: 32/40\nMP: 10/12\n```"],
  ["a label with no number", "Location: The Old Mill"],
  ["a mood label", "Mood: Tense"],
  ["bold mood label", "**Mood:** Wary, but curious"],
  ["a list of labels", "Status:\n- Health: 80%\n- Inventory: rope, lantern\n- Outfit: wool coat"],
  ["an emoji thought line", "💭 She doesn't trust him yet"],
  ["a thoughts label", "Thoughts: She doesn't trust him yet"],
  ["a mood tag", "<mood>anxious</mood>"],
  ["a stat in parentheses", "(Affection +2)"],
  ["a day and time header", "Day 3 | Evening"],
  ["a horizontal box rule", "────────────────"],
  ["data split by pipes with dots", "@set|room.light|dim"],
];
// A tracker can sit at the start, in the middle or at the end, with each line
// in backticks after a divider.
const trackerBlock = "___\n\n`Mood: flustered, pleased.`\n\n`Thoughts: Wait, did Corin just call my stitching neat?! Nobody says that about my stitching, it... makes my ears go hot.`\n\n`Fondness: 7%.`\n\n`Grudge: 0%.`";
const trackerProse = "Pell turned the hem over twice before she answered. \"It's only practice,\" she said, and set the needle down.";
describe("a tracker block anywhere leaves the reply finished, and is not a refusal", () => {
  for (const [where, text] of [
    ["at the end", trackerProse + "\n\n" + trackerBlock],
    ["at the start", trackerBlock + "\n\n" + trackerProse],
    ["in the middle", trackerProse + "\n\n" + trackerBlock + "\n\n" + trackerProse],
    ["at the end, with no backticks", trackerProse + "\n\n" + trackerBlock.replace(/`/g, "")],
  ])
    test(where, () => expect({ where, cut: cut(text, true), refused: refused(text) }).toEqual({ where, cut: false, refused: false }));
});

describe("a reply that ends on a tracker is finished", () => {
  for (const [n, t] of trackerEndings)
    test(n, () => expect({ n, cut: cut("Wren shut the door and leaned on it. The rain kept on.\n\n" + t, true) }).toEqual({ n, cut: false }));
});
// And one cut off inside what looks like a tracker or a line of dialogue is still cut.
describe("a tracker-shaped line cut off is still cut", () => {
  for (const t of ["Mara: I was going to", "Mood: she walks to the", "\u{1F4CD} She walked toward the", "She turned and said: Run | the", "Bram: Run, before the", "She typed run|walk into the"])
    test(t, () => expect({ t, cut: cut("Wren shut the door.\n\n" + t, true) }).toEqual({ t, cut: true }));
});
