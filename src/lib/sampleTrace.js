export const SAMPLE_TOOLS = [
  { type: "function", function: { name: "read_file", description: "Read a file from the repository by path.", parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } } },
  { type: "function", function: { name: "write_file", description: "Create or overwrite a file with full content.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] } } },
  { type: "function", function: { name: "edit_file", description: "Replace a hunk of an existing file with new text.", parameters: { type: "object", properties: { path: { type: "string" }, old: { type: "string" }, new: { type: "string" } }, required: ["path"] } } },
  { type: "function", function: { name: "apply_patch", description: "Apply a unified diff to the working tree.", parameters: { type: "object", properties: { patch: { type: "string" } }, required: ["patch"] } } },
  { type: "function", function: { name: "list_dir", description: "List directory entries for a path.", parameters: { type: "object", properties: { path: { type: "string" } } } } },
  { type: "function", function: { name: "grep_search", description: "Search the repository for a pattern.", parameters: { type: "object", properties: { pattern: { type: "string" } } } } },
  { type: "function", function: { name: "run_tests", description: "Run the pytest suite or a single test node.", parameters: { type: "object", properties: { target: { type: "string" } } } } },
  { type: "function", function: { name: "run_shell", description: "Execute a shell command in the sandbox.", parameters: { type: "object", properties: { command: { type: "string" } } } } },
  { type: "function", function: { name: "git_diff", description: "Show the working tree diff.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "git_commit", description: "Commit staged changes with a message.", parameters: { type: "object", properties: { message: { type: "string" } } } } },
  { type: "function", function: { name: "web_search", description: "Search the public web for documentation.", parameters: { type: "object", properties: { query: { type: "string" } } } } },
  { type: "function", function: { name: "think", description: "Record a private reasoning note before acting.", parameters: { type: "object", properties: { note: { type: "string" } } } } },
];

const FAILURE =
  "FAILED tests/test_models.py::test_author_str - AssertionError: 'Ada' != 'Ada Lovelace'\n" +
  "E   assert 'Ada' == 'Ada Lovelace'\n" +
  "E     - Ada Lovelace\n" +
  "E     + Ada";

let callSeq = 0;

const call = (name, args) => ({
  role: "assistant",
  content: "",
  tool_calls: [{ id: `call_${name}_${++callSeq}`, type: "function", function: { name, arguments: JSON.stringify(args) } }],
});

export const SAMPLE_TRACE = {
  task_id: "django__django-11099",
  tools: SAMPLE_TOOLS,
  messages: [
    {
      role: "user",
      content:
        "Fix the failing test tests/test_models.py::test_author_str in this Django checkout. The test expects str(author) to return the full name, not the username.",
    },
    call("read_file", { path: "tests/test_models.py" }),
    { role: "tool", content: "def test_author_str(self):\n    a = Author.objects.create(name='Ada Lovelace')\n    assert str(a) == 'Ada Lovelace'" },
    call("edit_file", { path: "django/db/models/author.py", old: "return self.username", new: "return self.name" }),
    { role: "tool", content: "Edited django/db/models/author.py (1 hunk applied)" },
    call("run_tests", { target: "tests/test_models.py::test_author_str" }),
    { role: "tool", content: FAILURE },
    call("edit_file", { path: "django/db/models/author.py", old: "return self.name", new: "return self.full_name" }),
    { role: "tool", content: FAILURE },
    call("edit_file", { path: "django/db/models/author.py", old: "return self.full_name", new: "return self.name or ''" }),
    { role: "tool", content: FAILURE },
    call("run_tests", { target: "tests/test_models.py::test_author_str" }),
    { role: "tool", content: FAILURE },
  ],
};