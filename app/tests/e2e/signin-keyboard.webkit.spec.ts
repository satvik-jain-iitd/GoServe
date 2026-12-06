// Story #1958 (S5 of epic #1953): the same keyboard cases in WebKit (iPhone), edge 47.
import { test, expect } from "@playwright/test";
import { keyboardCases } from "./signin-keyboard-cases";

keyboardCases(test, expect);
