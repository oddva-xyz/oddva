import { test } from "node:test";
import assert from "node:assert/strict";
import { previewCta, previewPoolsSource } from "./copy";

test("no live pools are promised before the house is deployed", () => {
  assert.doesNotMatch(previewCta(false), /live/i);
  assert.doesNotMatch(previewPoolsSource(false), /live/i);
});

test("live wording once the house is deployed", () => {
  assert.equal(previewCta(true), "Run it with live pools");
  assert.match(previewPoolsSource(true), /pick a live one/);
});
