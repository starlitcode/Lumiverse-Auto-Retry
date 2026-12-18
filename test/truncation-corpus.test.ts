// Two corpora of whole replies, run through the real cut-off check.
//
// One is finished replies, which it must never call cut off. One is replies
// that really were cut, which it must still catch. They share one file for a
// reason: every fix on the first side loosens a check, and the cost of
// loosening one too far is a cut reply passing as complete, which is the whole
// point of the second side.
//
// Reported as a reply that looked complete being thrown away, with no copy of
// the reply kept. There was nothing to reproduce from, so the check was turned
// on the shapes a model actually writes instead, and four of them were being
// read as cut: a height written 6'2", a measurement in inches, multiplication
// written 2*3, and a reply that ends on a bullet list.
import { expect, test, describe } from "bun:test";
import { __testing } from "../src/frontend";
const { looksTruncated } = __testing as any;

const FINISHED: Array<[string, string]> = [
  ["plain prose", "She closed the door and leaned against it, breathing hard."],
  ["dialogue", 'He looked up. "You came back," he said quietly.'],
  ["action asterisks", "*He leans against the doorway, arms folded.* You're late."],
  ["bold and italics", "That was **not** what she meant, and *everyone* knew it."],
  ["ellipsis ending", "She hesitated... then nodded."],
  ["emoji ending", "He grinned at her and shrugged 🙂"],
  ["question ending", 'She tilted her head. "Are you sure about this?"'],
  ["smart quotes", "“I never said that,” she muttered, looking away."],
  ["nested smart quotes", "“He told me ‘go home’ and left,” she said."],
  ["apostrophes", "It wasn't hers, and she couldn't say whose it was."],
  ["smart apostrophe", "It wasn’t hers, and she couldn’t say whose it was."],
  ["possessive plural", "The girls' coats were still hanging by the door."],
  ["decade", "He still dressed like it was the '90s."],
  ["single-quoted speech", "'Get out,' she said, and meant it."],
  ["height in feet and inches", 'He was 6\'2" and had to duck through the doorway.'],
  ["measurement in inches", 'The gap was barely 3" wide, but she squeezed through.'],
  ["temperature", "It was 40° out and she had no coat."],
  ["markdown list", "She counted what was left:\n\n* one match\n* half a candle\n* a knife"],
  ["dash list", "Supplies:\n- rope\n- water\n- a map she could not read"],
  ["divider asterisks", "He left.\n\n***\n\nThe room was quiet after that."],
  ["mood gauge", "Mood: ***\nShe said nothing else that night."],
  ["code block", "Here is the cipher:\n\n```\nXHFF QB\n```"],
  // Color markup another extension draws as color, ending the reply.
  // A tracker in a tag of its own, named with "_", which Lumiverse reads as
  // a tag like any other.
  ["a tracker in a tag with _ in its name", "Bram shut the gate behind him.\n\n<gate_log>\nday: 4 | quiet\n</gate_log>"],
  // The same, broken, with a quotation mark that never closes. The tag is
  // taken out whole, so its quotation mark is not read as speech left open.
  ["a broken tag with _ in its name", 'Wren set the cup down.\n<camp_log note="dusk>Day four, all quiet.</camp_log>'],
  ["dialogue in a font tag", 'Pell set the lamp down. <font color="#5a8fd0">"We leave at dawn."</font>'],
  ["dialogue in a [color] mark", 'Pell set the lamp down. [color=#5a8fd0]"We leave at dawn."[/color]'],
  ["dialogue in an escaped font tag", 'Pell set the lamp down. &lt;font color="#5a8fd0"&gt;"We leave at dawn."&lt;/font&gt;'],
  // A marker another extension asks the model to put on its own line. It
  // closes itself, so it opens nothing.
  ["self-closing marker on its own line", "Mara read the message twice and put the phone face down.\n<relay-mark ref=\"k22\"/>"],
  ["self-closing marker with a space", "Mara read the message twice and put the phone face down.\n<relay-mark ref=\"k22\" />"],
  ["inline code", "The sign read `NO ENTRY`, so she went in anyway."],
  ["math with asterisk", "Two rooms, three windows each, so 2*3 = 6 ways out."],
  ["stat widget", '<div class="card"><b>HP</b>: 12/20<br><b>Height</b>: 6\'2"</div>\n\nShe checked her wounds and stood.'],
  ["closed span color", '<span style="color:#f0f">"Run,"</span> he hissed, and she ran.'],
  ["closed think block", "<think>She is lying.</think>\n\n\"I believe you,\" he said."],
  ["closed Kimi thinking", "\u25c1think\u25b7The note is forged.\u25c1/think\u25b7He folded the letter and kept it."],
  ["closed begin and end of thought", "<|begin_of_thought|>The note is forged.<|end_of_thought|>\nHe folded the letter and kept it."],
  // Special tokens a local model's template can leave in the text. The close
  // ones to the cut replies with the same tokens below.
  ["begin and end of solution around the reply", "<|begin_of_thought|>The note is forged.<|end_of_thought|>\n<|begin_of_solution|>He folded the letter and kept it.<|end_of_solution|>"],
  ["a turn token in front of the reply", "<|assistant|>He folded the letter and kept it."],
  ["a separator token in front of the reply", "<|im_sep|>He folded the letter and kept it."],
  ["json status closed", 'Status: {"hp": 12, "sky": "clear"}\n\nShe pressed on.'],
  ["ends on closing quote", 'He shook his head. "Not tonight."'],
  ["ends on exclamation", "She threw the cup at the wall. It shattered!"],
  ["ends on a bracket", "He nodded (though he did not agree)."],
  ["multi paragraph", "The rain had stopped.\n\nShe stepped outside, and the air smelled like iron.\n\nNothing moved."],
  // A line the model opened without its quotation mark and closed with one.
  // The count is odd, but the reply ends outside its dialogue.
  ["a line opened without its mark, earlier on", 'Wren tapped the map. \'Cause the river is high this week," she said.\n\n"Pack light," she added.'],
  ["the same in font tags, before a hidden tag", 'Wren tapped the map. <font color="#7aa0c8">\'Cause the river is high this week."</font>\n\n<font color="#7aa0c8">"Pack light."</font><scene-cue mood="calm"></scene-cue>'],
  ["a speech over two paragraphs, the first left open", '"We go north at first light.\n\n"If the river is high, we take the ridge."'],
  ["a smart quote line opened without its mark", "Wren tapped the map. \u2018Cause the river is high,\u201D she said. \u201CPack light.\u201D"],
  ["long scene with quotes", '"I told you," she said. "I told you and you did not listen." He said nothing. What was there to say?'],
  ["reply ending in an action", "She turned away. *He watched her go.*"],
  ["colon then list ending", "There were three doors, and she picked the middle one."],
  ["number ending", "The clock read 3:47."],
  ["quote inside action", "*She whispers, \"not yet,\" and steps back.*"],
  ["contraction heavy", "Y'know, I'd've told you if I'd known, but I didn't, so here we are."],
  ["scene break", "He left at dawn.\n\n---\n\nBy noon she had packed everything she owned."],
  ["parenthetical aside", "He agreed (reluctantly, and only after she asked twice)."],
  ["two heights in one reply", 'She was 5\'4" and he was 6\'1", and the difference showed.'],
  ["leading apostrophe words", "'Twas her idea, and she'd tell 'em so herself."],
  ["nickname in quotes", 'They called him "Ghost" for a reason.'],
  ["ellipsis character", "She waited… and then the light went out."],
  ["quote then possessive", '"That is Marcus\'s coat," she said, pointing.'],
  ["numbered list ending", "Three rules:\n\n1. Do not look back\n2. Do not stop\n3. Do not speak"],
  ["stat lines ending", "She checked the panel.\n\nHP: 12/20\nStamina: 4/10"],
  ["asterisk footnote", "He said it was safe.*\n\n*He was lying."],
  ["bold label list", "Inventory:\n\n- **rope**, frayed\n- **water**, half a flask"],
  ["ends on a closing bracket after dialogue", 'She shrugged. "Suit yourself." (He did not.)'],
  ["price with a decimal", "The room cost 12.50 a night, and she paid in coins."],
  ["ratio with asterisk emphasis", "It was *two* against *five*, and she liked those odds."],
  ["closed details block then prose", "<details><summary>Aside</summary>\nShe wants to leave.\n</details>\n\nShe stood up and left."],
  ["reply ending on a closed details block", "She stood up.\n\n<details><summary>Notes</summary>\nbeat two\n</details>"],
  ["markdown table then prose", "| Who | Feels |\n| --- | --- |\n| Her | tired |\n\nShe sighed."],
  ["reply ending on a table row", "She sighed.\n\n| Who | Feels |\n| --- | --- |\n| Her | tired |"],
  ["html comment then prose", "<!-- beat: she leaves -->\nShe walked out into the rain."],
  ["self-closing break", "First line.<br/>Second line finished properly."],
  ["opening tag split over lines", '<font\n  color="#ffff00">"Careful."</font> She stepped back.'],
  ["nested tags", "<b><i>She ran.</i></b> Then she stopped."],
  ["blockquote then prose", "> She said it was fine.\n\nIt was not fine."],
  ["heading then prose", "## The kitchen\n\nHe put the kettle on and waited."],
  ["nested list, finished", "- one\n  - one a\n  - one b\n- two"],
  // A ">" inside a quoted attribute ends the tag early for anything reading
  // markup naively, and the leftover quotation mark then reads as dialogue
  // opened and never closed.
  ["a bracket inside a quoted attribute", '<span title="a > b">She smiled.</span> It was warm.'],
  ["structured thinking then a reply", "<think>\nBeats:\n1. he panics\n2. she softens\n</think>She reached for his hand."],
  ["a table inside the thinking", "<think>\n| beat | who |\n| --- | --- |\n| 1 | him |\n</think>He exhaled."],
  // A block of the model's own, closed on the line of its last entry or with
  // the reply right after the closing tag. The block is closed.
  ["a block closed on its last line", "<tally>\nLamps lit: 4\nOil left: half</tally>\n\nShe trimmed the last wick."],
  ["a block closed with the reply after it", "<tally>\nLamps lit: 4\n</tally> She trimmed the last wick."],
  ["a block closed with a space in the tag", "<tally>\nLamps lit: 4\n</ tally>\n\nShe trimmed the last wick."],
  // One label line under a divider, or a line of hashtags, that a card asks
  // for at the end of every reply. The close ones to these are in the cut
  // list below.
  ["one label line after a divider", "Ivo shut the ledger and blew out the lamp.\n\n---\nWhere: North Pier"],
  ["one label line after a row of stars", "Ivo shut the ledger and blew out the lamp.\n\n***\nWhere: North Pier"],
  ["one label line in bold, after a divider", "Ivo shut the ledger and blew out the lamp.\n\n---\n**Time:** Late evening"],
  ["one label line after a divider and an emoji", "Ivo shut the ledger and blew out the lamp.\n\n___\n\u{1F319} Moon Phase: waning"],
  ["a line of hashtags", "Ivo shut the ledger and blew out the lamp.\n\n#midnight-run #rivals"],
  ["one hashtag", "Ivo shut the ledger and blew out the lamp.\n\n#tidewatch"],
  // A letter or a note, ending on a sign-off with no punctuation of its own.
  ["letter signed with love", "I will be home before the frost comes, and I will bring the seeds you asked for.\n\nLove,\nTamsin"],
  ["letter signed yours always", "Keep the lamp lit on the east window so I can find the house.\n\nYours always,\nOdo"],
  ["note signed with a dash", "The key is under the blue pot. Do not let the goat in.\n— Ruth"],
  ["note signed with a rank and name", "Report to the lower dock at first bell. Bring the charts.\n- Captain Ferro"],
  ["note ending on xoxo", "See you at the fair tomorrow, and wear the green scarf!\n\nxoxo"],
  // A tracker in a tag a preset made up, closed, with one quote mark or
  // asterisk inside it that a stat line left unpaired.
  ["a closed tracker with one quote mark in it", 'Ivo shut the ledger. "Tomorrow," he said.\n\n<ledger>\nLast words: "the bridge\nMood: tired\n</ledger>'],
  ["a closed tracker with one asterisk in it", 'Ivo shut the ledger.\n\n<pc-state>\nWeather: *rain\n</pc-state>'],
];

describe("a finished reply is never called cut off", () => {
  for (const [name, text] of FINISHED) {
    test(name + " (no-punct check off)", () => {
      expect(looksTruncated(text, false, {})).toBe(false);
    });
    test(name + " (no-punct check on, which is the default)", () => {
      expect(looksTruncated(text, true, {})).toBe(false);
    });
  }
});

const CUT: Array<[string, string]> = [
  ["stops mid-word", "She reached for the handle and pu"],
  // A special token in front of the reply hid the cut.
  ["cut after a begin of solution", "<|begin_of_thought|>The note is forged.<|end_of_thought|>\n<|begin_of_solution|>He folded the letter and kept it, then reached for the"],
  ["cut after a turn token", "<|assistant|>He folded the letter and kept it, then reached for the"],
  ["cut after a separator token", "<|im_sep|>He folded the letter and kept it, then reached for the"],
  ["stops on a comma", "He turned to face her, hands shaking,"],
  ["stops on a semicolon", "The room was cold;"],
  ["dialogue cut inside an escaped font tag", 'Pell set the lamp down. &lt;font color="#5a8fd0"&gt;"We leave at'],
  ["dialogue opened, never closed", 'She grabbed his arm. "Wait, I need to tell you'],
  ["dialogue opened after a height", 'He was 6\'2". She looked up at him and said, "You never told me'],
  ["smart quote opened, never closed", "He shook his head. “That is not what happened"],
  // The close ones to a line opened without its mark: the last mark opens a
  // line, and the reply ends on a period, so only the quotes show the cut.
  ["dialogue opened again and cut, after a period", 'Wren said, "We go north." She paused. "If the river is high, we take the ridge.'],
  ["smart quote opened again and cut, after a period", "\u201CWe go north.\u201D She paused. \u201CIf the river is high, we take the ridge."],
  ["action asterisk opened", "*He steps forward, one hand raised"],
  ["code fence opened", "Here is the layout:\n\n```\nroom A"],
  ["inline code opened", "The sign said `NO ENT"],
  ["json opened", 'Status: {"hp": 12, "sky":'],
  ["think block opened", "<think>She is lying and I should"],
  ["Kimi thinking opened", "\u25c1think\u25b7The note is forged and he should"],
  ["begin of thought opened", "<|begin_of_thought|>The note is forged and he should"],
  ["custom block opened", "<story_plan>\nBeat one: she leaves"],
  ["marker opened and never closed", "Mara read the message twice and put the phone face down.\n<relay-mark ref=\"k22\">"],
  ["a block opened, closed on no line, ending on a period", "<tally>\nLamps lit: 4\nOil left: half."],
  ["html container opened", '<div class="card"><b>HP</b>: 12'],
  ["stops on a letter with no punctuation", "She walked to the window and looked out at the empty street below and then she"],
  ["list then cut mid-item", "Supplies:\n- rope\n- water\n- a map she could not"],
  ["multiplication then cut open action", "Two rooms, 2*3 ways out. *She counted them again"],
  ["details block left open", "<details><summary>Notes</summary>\nbeat two"],
  ["table cut mid-row", "| Who | Feels |\n| --- | --- |\n| Her | ti"],
  ["reply ending on a heading", "He left.\n\n## The kitchen"],
  ["list cut after a joining word", "- lock the door\n- draw the curtains and"],
  ["list cut after an article", "- lock the door\n- draw the"],
  ["thinking cut mid-structure", "<think>\nBeats:\n1. he panics\n2. she sof"],
  // Close to one label line, and still cut. Without a divider above it, a
  // label line is read as a line of dialogue, which may be cut.
  ["a name and a line of dialogue cut after a scene", "Ivo shut the ledger and blew out the lamp.\n\nMara: I was going"],
  ["a bold name and a line of dialogue, cut", "Ivo shut the ledger and blew out the lamp.\n\n**Mara:** I never wanted"],
  ["a name and a question, cut", "Ivo shut the ledger and blew out the lamp.\n\nMara: Do you remember when"],
  ["a name and a line cut after a comma and more", "Ivo shut the ledger and blew out the lamp.\n\nMara: Hold on, let me"],
  ["one line of dialogue with a name, cut", "Mara: I was going"],
  ["one label line with no divider above it", "Ivo shut the ledger and blew out the lamp.\n\nWhere: North Pier"],
  ["a divider and one label line with nothing above them", "---\nMara: I was going"],
  ["a sentence cut after a colon", "Ivo leaned closer.\n\nHe muttered: we should never have come down"],
  ["a label line cut on a joining word", "Ivo shut the ledger.\n\nNext: Ivo walks to the"],
  ["a name and a long line of dialogue, cut", "Ivo shut the ledger.\n\nIvo: I was going to tell you about the ledger first"],
  // Close to a line of hashtags, and still cut.
  ["a hashtag inside a cut sentence", "She tagged the post #tidewatch and then she"],
  // Close to a sign-off, and still cut off.
  ["sign-off after a cut sentence", "I will be home before the frost comes, and I will bring the\n\nLove,\nTamsin"],
  ["a short line after a comma line that is not a closing", "He paused,\nthen"],
  ["a dash line that is dialogue", "She turned at the door.\n— Where are you"],
  ["a closing with too many words after it", "Keep the lamp lit.\n\nYours always,\nOdo and the rest of the crew who"],
  ["a dash name after a cut sentence", "The key is under the blue pot and the\n— Ruth"],
  // Close to a closed tracker, and still cut: the open quote is in the story.
  ["dialogue left open before a closed tracker", 'Ivo shut the ledger. "Tomorrow we take the\n\n<ledger>\nMood: tired\n</ledger>'],
];

describe("a reply that was cut off is still caught", () => {
  for (const [name, text] of CUT) {
    test(name, () => {
      expect(looksTruncated(text, true, {})).toBe(true);
    });
  }
});
