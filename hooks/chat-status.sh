#!/bin/sh
# The PreToolUse hook (hooks.json), on every tool call of every session: one test for a file, and Python
# (chat.py --status) only while a chat message waits for its answer. The test stays in shell because starting
# Python costs about 30 ms a tool call; it lives here, not in hooks.json, because the plugin directory refuses a
# hook command with any variable but ${CLAUDE_PLUGIN_ROOT}. A hook must never get in the way: always exit 0.
[ -e "${SOCRATIC_HOME:-$HOME/socratic-sessions}/.chat-waiting" ] || exit 0
python3 "${0%/*}/../canvas/chat.py" --status
exit 0
