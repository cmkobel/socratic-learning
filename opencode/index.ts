/**
 * The socratic plugin, for OpenCode.
 *
 * OpenCode does not read a Claude Code plugin: `.claude-plugin/`, the SessionStart hook file and a root
 * `skills/` folder are invisible to it. So nothing here is a copy of the rules. This file registers the
 * files that already exist, at load time: the skill, a `/socratic` command that carries its arguments (an
 * OpenCode skill takes none), the board-builder as a subagent, and the due-review notice that Claude Code
 * gets from `hooks/hooks.json`. Edit the canonical files; both harnesses follow.
 *
 * Add the folder to `opencode.json`:   { "plugins": ["./opencode"] }
 */
import { execFile } from "node:child_process"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { Plugin, Skill } from "@opencode/plugin"

/** `<root>`: this folder is `<root>/opencode/`, so its parent holds `skills/`, `agents/` and `bin/`. */
const here = dirname(fileURLToPath(import.meta.url))

interface Markdown {
  data: Record<string, string>
  body: string
}

/** The frontmatter of a skill or agent file, and the body without it (the body is what a harness wants). */
function readMarkdown(path: string): Markdown {
  const text = readFileSync(path, "utf8")
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!match) return { data: {}, body: text }
  const data: Record<string, string> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const at = line.indexOf(":")
    if (at <= 0) continue // keys only; the frontmatter in this plugin has no nested values
    data[line.slice(0, at).trim()] = line.slice(at + 1).trim().replace(/^["']|["']$/g, "")
  }
  return { data, body: text.slice(match[0].length) }
}

/**
 * OpenCode has no plugin-root variable and no plugin `bin/` on PATH. Prepend the resolved paths so the
 * canonical instructions stay harness-neutral: `<root>` and the three commands mean real paths from here on.
 */
function opencodePreamble(root: string): string {
  const bin = join(root, "bin")
  return [
    `OpenCode: \`<root>\` is \`${root}\`, and \`socratic-canvas\`, \`socratic-selftest\` and`,
    `\`socratic-review\` live at \`${bin}/…\`, not on PATH.`,
    "",
  ].join("\n")
}

/** What a due review would say, or "" when nothing is due. A failing script never interrupts a prompt. */
function dueNotice(script: string): Promise<string> {
  return new Promise((resolve) => {
    execFile("python3", [script, "due", "--daily"], { timeout: 10_000 }, (error, stdout) => {
      resolve(error ? "" : stdout.trim())
    })
  })
}

/** The command's arguments, as the skill would receive them from `/socratic …` in Claude Code. */
function dispatch(args: string): string {
  const said = args.trim()
  return [
    'Load the `socratic` skill with the skill tool (id "socratic"), then do what it says.',
    said ? `Arguments: ${said}` : "No arguments: list the sessions, what is due, and ask what to do.",
  ].join("\n\n")
}

export default Plugin.define({
  id: "socratic",

  async setup(ctx) {
    const root = typeof ctx.options.root === "string" ? ctx.options.root : dirname(here)
    const preamble = opencodePreamble(root)

    // The skill. Its body keeps `reference/…` relative to this path, so supporting files resolve as in Claude Code.
    const skillPath = join(root, "skills", "socratic", "SKILL.md")
    const skill = readMarkdown(skillPath)
    await ctx.skill.transform((editor) => {
      editor.add({
        id: Skill.ID.make("socratic"),
        name: Skill.Name.make(skill.data.name || "Socratic learning"),
        description: skill.data.description,
        path: Skill.Info.fields.path.make(skillPath),
        content: preamble + skill.body,
      })
    })

    // `/socratic <topic>`: a command, because an OpenCode skill receives no arguments.
    await ctx.command.transform((editor) => {
      editor.add({
        name: "socratic",
        description:
          "Socratic learning with a live canvas: /socratic <topic>, resume <name>, review [name], end <name>",
        execute: async ({ sessionID, prompt, delivery }) => {
          await ctx.session.prompt({ ...prompt, sessionID, delivery, text: dispatch(prompt.text) })
        },
      })
    })

    // The board builder: a subagent, so it stays out of the main agent list (OpenCode defaults it to primary).
    const agent = readMarkdown(join(root, "agents", "board-builder.md"))
    await ctx.agent.transform((editor) => {
      editor.update("board-builder", (draft) => {
        draft.mode = "subagent"
        draft.description = agent.data.description
        draft.system = preamble + agent.body
      })
    })

    // What `hooks/hooks.json` does at SessionStart in Claude Code: say what is due, once per session
    // and once a day (`--daily`), as an instruction entry rather than a fake user message.
    const script = join(root, "bin", "socratic-review")
    const announced = new Set<string>()
    await ctx.session.hook("prompt", async (event) => {
      if (announced.has(event.sessionID)) return
      announced.add(event.sessionID)
      try {
        const session = await ctx.session.get({ sessionID: event.sessionID })
        if (session.parentID) return // a subagent session: not the learner's
        const notice = await dueNotice(script)
        if (!notice) return
        await ctx.session.instructions.entry.put({ sessionID: event.sessionID, key: "socratic-review", value: notice })
      } catch {
        // A missing python3 or an unreadable $SOCRATIC_HOME must not block the prompt.
      }
    })
  },
})
