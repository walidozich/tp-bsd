// Entry point. DOM wiring only; cipher logic lives in src/ciphers/.

import { wireTabs } from "./tabs.js";
import { wireCaesar } from "./caesar.js";
import { wireSubstitution } from "./substitution.js";
import { wireTransposition } from "./transposition.js";
import { wireVigenere } from "./vigenere.js";
import { wireBreaker } from "./breaker.js";
import { wireRsa } from "./rsa.js";
import { wireRsaBreak } from "./rsa-break.js";
import { wireSha256Text, wireSha256Files } from "./sha256.js";
import { wirePassword } from "./password.js";
import { wireCopyButtons } from "./copy.js";
import { wireSliders } from "./sliders.js";

wireTabs();
wireCaesar();
wireSubstitution();
wireTransposition();
wireVigenere();
wireBreaker();
wireRsa();
wireRsaBreak();
wireSha256Text();
wireSha256Files();
wirePassword();
wireCopyButtons();
wireSliders();
