// Story #1958 (S5 of epic #1953): the keyboard never moves the screen. Chromium here; signin-keyboard.webkit.spec.ts runs the same in WebKit.
import { test, expect } from "@playwright/test";
import { keyboardCases } from "./signin-keyboard-cases";

keyboardCases(test, expect);
