/** Tells praise for one real thing from praise that fits any post. Whether it's true is up to the second look. */

/** These fit any post, whatever stands around them. */
const STOCK = /\b(?:(?:great|good|nice|awesome|amazing|fantastic|brilliant|excellent) (?:job|work)|(?:nice|good|great) one|well done|well played|love (?:this|it)|(?:cool|awesome|nice) idea|(?:awesome|great|nice|cool|amazing|fantastic|brilliant) game|thanks for|thank you for|keep (?:it up|up the)|congrat\w*|welcome to)\b/i;
const PRAISE = /\b(?:great|awesome|amazing|nice|cool|fantastic|brilliant|excellent|wonderful|perfect|lovely|superb|impressive|good|best|fun|love)\b/gi;
/** Says nothing about what's good. */
const EMPTY = new Set(("a an and the this that these those it its is was are were be been i im ive you your youve my me we they he she his her so such what how very really pretty quite truly just absolutely definitely simply totally one ones of for to in on at with from by as or but not all here there have has had do does did can will would "
  + "game games idea ideas job work post piece pieces board design designs creation stuff concept variant twist thing things chess play played playing like liked feels feel looks look seems made make makes making maker overall whole time still too much more thought").split(" "));

const tells = (part: string) => part.replace(PRAISE, " ").toLowerCase().replace(/['’]/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w && !EMPTY.has(w)).length;

/** A sentence with a praise word has to name something itself, and the whole line at least two things. So
 *  one "Amazing." among exact words is empty too. */
export function emptyPraise(say: string): boolean {
  if (STOCK.test(say)) return true;
  const praise = say.split(/[.!?;:]+/).filter((part) => part.replace(PRAISE, " ") !== part);
  return praise.length > 0 && (tells(say) < 2 || praise.some((part) => !tells(part)));
}
