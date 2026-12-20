import assert from "node:assert/strict"
import test from "node:test"
import { lengthsFrom, motionFrom, opacityOf, pxOf, timeInMs, unreadToken } from "../registry/priority-nav-tokens.ts"

test("a time reads in milliseconds or seconds", () => {
  assert.equal(timeInMs("110ms", -1), 110)
  assert.equal(timeInMs(" .2s ", -1), 200)
  assert.equal(timeInMs("0s", -1), 0)
})

test("a time the component cannot read gives the fallback", () => {
  for (const text of ["", "110", "fast", "calc(100ms * 2)", "-5ms", "110px"]) assert.equal(timeInMs(text, -1), -1, text)
})

test("a resolved length reads in px", () => {
  assert.equal(pxOf("6.4px", -1), 6.4)
  assert.equal(pxOf(" -10px ", -1), -10)
  assert.equal(pxOf("0px", -1), 0)
  for (const text of ["", "4", ".4rem", "10%", "auto"]) assert.equal(pxOf(text, -1), -1, text)
})

test("an opacity reads as a number or a percentage from 0 to 1", () => {
  assert.equal(opacityOf(".48", -1), .48)
  assert.equal(opacityOf("50%", -1), .5)
  for (const text of ["", "1.5", "-0.1", "half"]) assert.equal(opacityOf(text, -1), -1, text)
})

test("tokens the component cannot read give still motion and no offset", () => {
  const style = {
    getPropertyValue: (name: string) => ({
      "--pn-motion-duration": "calc(100ms * 2)",
      "--pn-motion-easing": "springy",
      "--pn-enter-opacity": "half",
    })[name] ?? "",
  }
  assert.deepEqual(motionFrom(style, value => value !== "springy"), {
    duration: unreadToken.duration,
    easing: unreadToken.easing,
    enterOpacity: unreadToken.enterOpacity,
  })
  assert.deepEqual(lengthsFrom({ marginBlockStart: "10%", marginInlineStart: "auto" }), {
    panelOffset: unreadToken.panelOffset,
    exitShift: unreadToken.exitShift,
  })
  assert.deepEqual(unreadToken, { duration: 0, easing: "linear", enterOpacity: 1, exitShift: 0, panelOffset: 0 })
})

test("an element with no computed style reads as still motion and no offset", () => {
  assert.deepEqual(motionFrom(undefined, () => true), { duration: 0, easing: "linear", enterOpacity: 1 })
  assert.deepEqual(lengthsFrom(undefined), { panelOffset: 0, exitShift: 0 })
})
