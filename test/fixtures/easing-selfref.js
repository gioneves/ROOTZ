// Synthetic table that is NOT self-contained: `bounceIn` calls the table
// through the variable it is being assigned to — and that variable is NOT
// named `yn`, so the extractor has to DETECT the self-reference, not assume it.
const QQ={linear:function(t){return t},bounceOut:function(t){return t*t},bounceIn:function(t){return 1-QQ.bounceOut(1-t)}};
