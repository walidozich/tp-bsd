// Entry point. DOM wiring only; cipher logic lives in src/ciphers/.

import { wireTabs } from "./tabs.js";
import { wireCaesar } from "./caesar.js";
import { wireSubstitution } from "./substitution.js";

wireTabs();
wireCaesar();
wireSubstitution();
