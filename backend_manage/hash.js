let b;
try { b = require("bcryptjs"); } catch (e) { b = require("bcrypt"); }
b.hash("admin123", 10).then(h => console.log(h));

