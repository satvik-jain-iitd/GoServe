// Design rule 15 on the sign-in fields (epic #1953), WebKit (iPhone). The cases: signin-field-focus-cases.ts.
import { test, expect } from "@playwright/test";
import { focusCases } from "./signin-field-focus-cases";

focusCases(test, expect);
