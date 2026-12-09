import {it,expect} from "vitest";
import {buildIntelligencePdf} from "../src";
it("creates a valid PDF byte stream",()=>{const bytes=buildIntelligencePdf({observations:[{t:1,value:82}],notes:["Local-only report"]});expect(bytes.length).toBeGreaterThan(500);expect(new TextDecoder().decode(bytes.slice(0,5))).toBe("%PDF-")});
