# What costs money

## In short

- Auto Retry itself is free. It charges nothing, and it has no account or server of its own.
- Finding a bad reply is free. Every check runs in code in your browser. No model is asked whether a reply failed.
- What can cost money is a new reply. A retry or a continue asks your chat model again, through the connection the chat uses, and your provider bills you for it, the same as for any reply.
- A model can also be free. Some online providers have free models or a free plan, and a model on your own computer costs nothing per reply.
- Auto Retry uses no model of its own, and no other connection.

## What is free

- Every check on a reply: errors, empty replies, a reply that stops coming in, refusals, a reply cut off, thinking stuck in a loop. See [When it retries](detection.md).
- The retry notes. A note is text added to the next try. It makes that try a little longer, so it may cost a little more, but it is not a new reply of its own.
- The Log, Debug info, the floating button, and the switches.

## What asks for a new reply

| What happens | When | Replies paid for |
| --- | --- | --- |
| A retry | A reply fails a check | 1 for each try, up to **Most tries per message**, 3 by default |
| A continue | A reply is cut off, with **When a reply is cut off** on Continue, the default | 1 for each continue, up to **Most continues in a row**, 2 by default |
| **Several tries at once** | From the second try on, with it switched on. Off by default. | 1 for each reply sent at once. See [What it costs](tries-at-once.md#what-it-costs). |
| **Retry with a note** | You press it | 1 |

A provider that turns a request away, such as when you sent too many requests too fast, usually does not bill for it. A reply that comes back and fails a check, such as a refusal, is billed by most providers, since the model wrote it.

## The most one message can cost

Continues are not tries, so they have a limit of their own. With the default settings:

- A message that fails every check costs up to 4 replies: the first one and 3 tries.
- A message cut off every time costs up to 12: each of the 4 replies can be continued twice.
- With **Several tries at once** on and 3 at once, a message that fails every try costs up to 7 replies. See [What it costs](tries-at-once.md#what-it-costs).

A message that passes the first time costs nothing extra.

## Spending less

- Lower **Most tries per message**. 1 or 2 catches most bad replies.
- Keep **Several tries at once** off, the default.
- For a reply that is cut off, keep **When a reply is cut off** on Continue. A continue writes only the rest of the reply, while a retry writes the whole reply again and runs into the same limit.
- Raise the longest answer on your connection's preset in Lumiverse, so fewer replies are cut off.
- Switch off a check that catches replies you would keep. Each reply it catches is paid for again.
- Use a free model, online or on your own computer. An online one often has a limit on how much you can use it in a minute or a day.

---

[Back to the README](../README.md)
