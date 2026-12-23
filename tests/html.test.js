import { test } from "node:test";
import assert from "node:assert/strict";
import { escape, html, plural, segmented } from "../src/html.js";

test("escape encodes markup characters and treats nullish values as empty", () => {
  assert.equal(
    escape(`<a href="x">'&'</a>`),
    "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
  );
  assert.equal(escape(null), "");
  assert.equal(escape(0), "0");
});

test("html removes template line breaks but keeps values and inline spaces", () => {
  const notes = "line one\n  line two";
  assert.equal(
    html`<div>
      <span>${1} set</span>
      <p>${notes}</p>
    </div>`,
    "<div><span>1 set</span><p>line one\n  line two</p></div>",
  );
});

test("plural adds an s for every count except one", () => {
  assert.equal(plural(1, "set"), "1 set");
  assert.equal(plural(0, "set"), "0 sets");
  assert.equal(plural(2, "set"), "2 sets");
});

test("segmented marks only the current option as pressed", () => {
  const markup = segmented(
    [
      ["a", "A"],
      ["b", "B"],
    ],
    "b",
    { action: "pick", name: "choice", label: "Pick one", className: "picker" },
  );
  assert.match(
    markup,
    /^<div class="segmented picker" role="group" aria-label="Pick one">/,
  );
  assert.match(markup, /data-choice="a" class="" aria-pressed="false">A</);
  assert.match(
    markup,
    /data-choice="b" class="selected" aria-pressed="true">B</,
  );
});
