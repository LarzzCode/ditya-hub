/**
 * PostCSS plugin to downlevel modern CSS features for Android 8.1 WebView (Chrome 61-106).
 * Handles:
 *  - light-dark(light, dark) -> dark default + scoped html[data-theme="light"] and prefers-color-scheme: light rules
 *  - Logical properties -> physical properties (inline-size, block-size, padding/margin/border/inset-inline/block, inset, place-items)
 *  - dvh/svh/lvh -> vh fallback before modern declaration
 *  - clamp()/min()/max() -> static px/percent fallback calibrated for 360x640 viewport
 *  - Flexbox gap -> html.no-flex-gap margin sibling fallback
 */

function splitTopLevel(input, delimiter = ',') {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === '\\') {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') depth += 1;
    else if (ch === ')' && depth > 0) depth -= 1;
    else if (ch === delimiter && depth === 0) {
      parts.push(input.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(input.slice(start).trim());
  return parts;
}

function splitTopLevelWhitespace(input) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let token = '';
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      token += ch;
      if (ch === '\\' && i + 1 < input.length) {
        i += 1;
        token += input[i];
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      token += ch;
      continue;
    }
    if (ch === '(') {
      depth += 1;
      token += ch;
      continue;
    }
    if (ch === ')' && depth > 0) {
      depth -= 1;
      token += ch;
      continue;
    }
    if (/\s/.test(ch) && depth === 0) {
      if (token) {
        parts.push(token);
        token = '';
      }
      continue;
    }
    token += ch;
  }
  if (token) parts.push(token);
  return parts;
}

function findMatchingParen(str, openIdx) {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      if (ch === '\\') {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function replaceFuncCalls(input, fnName, replacer) {
  let out = '';
  let idx = 0;
  const lower = input.toLowerCase();
  const target = `${fnName.toLowerCase()}(`;
  while (idx < input.length) {
    const found = lower.indexOf(target, idx);
    if (found === -1) {
      out += input.slice(idx);
      break;
    }
    // Avoid matching a suffix like "my-min(" or "vmax("
    const prev = found > 0 ? input[found - 1] : '';
    if (prev && /[a-zA-Z0-9_-]/.test(prev)) {
      out += input.slice(idx, found + target.length);
      idx = found + target.length;
      continue;
    }
    const openIdx = found + fnName.length;
    const closeIdx = findMatchingParen(input, openIdx);
    if (closeIdx === -1) {
      out += input.slice(idx);
      break;
    }
    out += input.slice(idx, found);
    const inner = input.slice(openIdx + 1, closeIdx);
    const args = splitTopLevel(inner, ',');
    out += replacer(args, input.slice(found, closeIdx + 1));
    idx = closeIdx + 1;
  }
  return out;
}

function resolveLightDark(value) {
  let hasLightDark = false;
  const replaceMode = (str, pickLight) =>
    replaceFuncCalls(str, 'light-dark', (args, full) => {
      if (args.length !== 2) return full;
      hasLightDark = true;
      const chosen = pickLight ? args[0] : args[1];
      return replaceMode(chosen, pickLight);
    });

  const darkValue = replaceMode(value, false);
  if (!hasLightDark) {
    return { changed: false, darkValue: value, lightValue: value };
  }
  const lightValue = replaceMode(value, true);
  return { changed: true, darkValue, lightValue };
}

function scopeLightSelector(selector, themeAttr) {
  const targetRoot = `html[data-theme="${themeAttr}"]`;
  return splitTopLevel(selector, ',')
    .map((raw) => {
      const sel = raw.trim();
      if (!sel) return sel;
      if (sel === ':root' || sel === 'html') return targetRoot;
      if (/^:root(?=[\s.:#\[>+~])/.test(sel)) {
        return sel.replace(/^:root/, targetRoot);
      }
      if (/^html(?=[\s.:#\[>+~])/.test(sel)) {
        return sel.replace(/^html/, targetRoot);
      }
      return `${targetRoot} ${sel}`;
    })
    .filter(Boolean)
    .join(', ');
}

function isInsideKeyframes(node) {
  let cur = node.parent;
  while (cur) {
    if (cur.type === 'atrule' && /keyframes$/i.test(cur.name)) return true;
    cur = cur.parent;
  }
  return false;
}

function toPxNumber(token) {
  const t = token.trim();
  const m = t.match(/^(-?\d*\.?\d+)(px|rem|em|vw|vh|dvh|svh|lvh|%)?$/i);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return null;
  const unit = (m[2] || '').toLowerCase();
  if (unit === '' && num === 0) return { kind: 'px', val: 0 };
  if (unit === 'px') return { kind: 'px', val: num };
  if (unit === 'rem' || unit === 'em') return { kind: 'px', val: num * 16 };
  if (unit === 'vw') return { kind: 'px', val: num * 3.6 };
  if (unit === 'vh' || unit === 'dvh' || unit === 'svh' || unit === 'lvh') {
    return { kind: 'px', val: num * 6.4 };
  }
  if (unit === '%') return { kind: 'percent', val: num };
  return null;
}

function evalLinearExprPx(expr) {
  // Strip outer whitespace and handle env() fallback
  let cleaned = expr.trim();
  cleaned = replaceFuncCalls(cleaned, 'env', (args) => (args[1] ? args[1].trim() : '0px'));
  // Simple + / - evaluation if all terms resolve to px
  const direct = toPxNumber(cleaned);
  if (direct) return direct;
  if (/^calc\(/i.test(cleaned)) {
    const closeIdx = findMatchingParen(cleaned, 4);
    if (closeIdx === cleaned.length - 1) {
      return evalLinearExprPx(cleaned.slice(5, closeIdx));
    }
  }
  // Support basic "a + b" or "a - b" with spaces around operator
  const tokens = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '(') depth += 1;
    else if (ch === ')' && depth > 0) depth -= 1;
    if (
      depth === 0 &&
      (ch === '+' || ch === '-') &&
      i > 0 &&
      cleaned[i - 1] === ' ' &&
      cleaned[i + 1] === ' '
    ) {
      if (cur.trim()) tokens.push(cur.trim());
      tokens.push(ch);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) tokens.push(cur.trim());
  if (tokens.length < 3 || tokens.length % 2 === 0) return null;

  let acc = toPxNumber(tokens[0]);
  if (!acc || acc.kind !== 'px') return null;
  let total = acc.val;
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const rhs = evalLinearExprPx(tokens[i + 1]);
    if (!rhs || rhs.kind !== 'px') return null;
    total = op === '+' ? total + rhs.val : total - rhs.val;
  }
  return { kind: 'px', val: total };
}

function formatPx(val) {
  const rounded = Math.round(val * 100) / 100;
  return `${rounded}px`;
}

function evaluateMathFallback(value) {
  let out = value;
  // Convert dvh/svh/lvh to vh
  out = out.replace(/(-?\d*\.?\d+)(dvh|svh|lvh)\b/gi, '$1vh');
  // Replace env(safe-area-inset-*, fallback) inside fallback values
  let prev;
  do {
    prev = out;
    out = replaceFuncCalls(out, 'clamp', (args) => {
      if (args.length !== 3) return args[0] || '0px';
      const a = evalLinearExprPx(args[0]);
      const b = evalLinearExprPx(args[1]);
      const c = evalLinearExprPx(args[2]);
      if (a?.kind === 'px' && b?.kind === 'px' && c?.kind === 'px') {
        const clamped = Math.max(a.val, Math.min(b.val, c.val));
        return formatPx(clamped);
      }
      return args[0].trim();
    });
    out = replaceFuncCalls(out, 'min', (args) => {
      if (args.length === 0) return '0px';
      const evaluated = args.map((arg) => ({ raw: arg.trim(), parsed: evalLinearExprPx(arg) }));
      const has100Pct = evaluated.some((e) => e.parsed?.kind === 'percent' && e.parsed.val === 100);
      const pxItems = evaluated.filter((e) => e.parsed?.kind === 'px');
      if (has100Pct && pxItems.length === evaluated.length - 1) {
        const minPx = Math.min(...pxItems.map((e) => e.parsed.val));
        if (minPx > 360) return '100%';
        return formatPx(minPx);
      }
      if (pxItems.length === evaluated.length) {
        return formatPx(Math.min(...pxItems.map((e) => e.parsed.val)));
      }
      const firstStatic = evaluated.find((e) => !/var\(|env\(|calc\(/i.test(e.raw));
      return firstStatic ? firstStatic.raw : evaluated[0].raw;
    });
    out = replaceFuncCalls(out, 'max', (args) => {
      if (args.length === 0) return '0px';
      const evaluated = args.map((arg) => ({ raw: arg.trim(), parsed: evalLinearExprPx(arg) }));
      if (evaluated.every((e) => e.parsed?.kind === 'px')) {
        return formatPx(Math.max(...evaluated.map((e) => e.parsed.val)));
      }
      // Prefer non-env/non-var static value when available, else first arg
      const cleanedArgs = evaluated.map((e) =>
        replaceFuncCalls(e.raw, 'env', (envArgs) => (envArgs[1] ? envArgs[1].trim() : '0px'))
      );
      const reEvaluated = cleanedArgs.map((raw) => ({ raw, parsed: evalLinearExprPx(raw) }));
      if (reEvaluated.every((e) => e.parsed?.kind === 'px')) {
        return formatPx(Math.max(...reEvaluated.map((e) => e.parsed.val)));
      }
      return cleanedArgs[0];
    });
  } while (out !== prev);

  return out;
}

const SIMPLE_PROP_MAP = {
  'inline-size': 'width',
  'min-inline-size': 'min-width',
  'max-inline-size': 'max-width',
  'block-size': 'height',
  'min-block-size': 'min-height',
  'max-block-size': 'max-height',
  'inset-inline-start': 'left',
  'inset-inline-end': 'right',
  'inset-block-start': 'top',
  'inset-block-end': 'bottom',
  'padding-inline-start': 'padding-left',
  'padding-inline-end': 'padding-right',
  'padding-block-start': 'padding-top',
  'padding-block-end': 'padding-bottom',
  'margin-inline-start': 'margin-left',
  'margin-inline-end': 'margin-right',
  'margin-block-start': 'margin-top',
  'margin-block-end': 'margin-bottom',
  'border-inline-start': 'border-left',
  'border-inline-end': 'border-right',
  'border-block-start': 'border-top',
  'border-block-end': 'border-bottom',
  'border-inline-start-width': 'border-left-width',
  'border-inline-end-width': 'border-right-width',
  'border-block-start-width': 'border-top-width',
  'border-block-end-width': 'border-bottom-width',
  'border-inline-start-style': 'border-left-style',
  'border-inline-end-style': 'border-right-style',
  'border-block-start-style': 'border-top-style',
  'border-block-end-style': 'border-bottom-style',
  'border-inline-start-color': 'border-left-color',
  'border-inline-end-color': 'border-right-color',
  'border-block-start-color': 'border-top-color',
  'border-block-end-color': 'border-bottom-color',
  'border-start-start-radius': 'border-top-left-radius',
  'border-start-end-radius': 'border-top-right-radius',
  'border-end-start-radius': 'border-bottom-left-radius',
  'border-end-end-radius': 'border-bottom-right-radius',
  'scroll-padding-inline-start': 'scroll-padding-left',
  'scroll-padding-inline-end': 'scroll-padding-right',
  'scroll-padding-block-start': 'scroll-padding-top',
  'scroll-padding-block-end': 'scroll-padding-bottom',
  'scroll-margin-inline-start': 'scroll-margin-left',
  'scroll-margin-inline-end': 'scroll-margin-right',
  'scroll-margin-block-start': 'scroll-margin-top',
  'scroll-margin-block-end': 'scroll-margin-bottom',
};

const SHORTHAND_PAIR_MAP = {
  'padding-inline': ['padding-left', 'padding-right'],
  'padding-block': ['padding-top', 'padding-bottom'],
  'margin-inline': ['margin-left', 'margin-right'],
  'margin-block': ['margin-top', 'margin-bottom'],
  'inset-inline': ['left', 'right'],
  'inset-block': ['top', 'bottom'],
  'border-inline': ['border-left', 'border-right'],
  'border-block': ['border-top', 'border-bottom'],
  'border-inline-width': ['border-left-width', 'border-right-width'],
  'border-block-width': ['border-top-width', 'border-bottom-width'],
  'border-inline-style': ['border-left-style', 'border-right-style'],
  'border-block-style': ['border-top-style', 'border-bottom-style'],
  'border-inline-color': ['border-left-color', 'border-right-color'],
  'border-block-color': ['border-top-color', 'border-bottom-color'],
  'scroll-padding-inline': ['scroll-padding-left', 'scroll-padding-right'],
  'scroll-padding-block': ['scroll-padding-top', 'scroll-padding-bottom'],
  'scroll-margin-inline': ['scroll-margin-left', 'scroll-margin-right'],
  'scroll-margin-block': ['scroll-margin-top', 'scroll-margin-bottom'],
};

function convertLogicalDecl(decl, helpers) {
  const prop = decl.prop.toLowerCase();
  if (SIMPLE_PROP_MAP[prop]) {
    decl.prop = SIMPLE_PROP_MAP[prop];
    return;
  }
  if (SHORTHAND_PAIR_MAP[prop]) {
    const [p1, p2] = SHORTHAND_PAIR_MAP[prop];
    const parts = splitTopLevelWhitespace(decl.value);
    const isBorderMulti = (prop === 'border-inline' || prop === 'border-block');
    if (isBorderMulti || parts.length === 1) {
      decl.cloneBefore({ prop: p1, value: decl.value, important: decl.important });
      decl.prop = p2;
      return;
    }
    if (parts.length >= 2) {
      decl.cloneBefore({ prop: p1, value: parts[0], important: decl.important });
      decl.prop = p2;
      decl.value = parts[1];
      return;
    }
  }
  if (prop === 'inset') {
    const parts = splitTopLevelWhitespace(decl.value);
    let t = parts[0] || '0';
    let r = t;
    let b = t;
    let l = t;
    if (parts.length === 2) {
      r = parts[1];
      l = parts[1];
    } else if (parts.length === 3) {
      r = parts[1];
      l = parts[1];
      b = parts[2];
    } else if (parts.length >= 4) {
      r = parts[1];
      b = parts[2];
      l = parts[3];
    }
    decl.cloneBefore({ prop: 'top', value: t, important: decl.important });
    decl.cloneBefore({ prop: 'right', value: r, important: decl.important });
    decl.cloneBefore({ prop: 'bottom', value: b, important: decl.important });
    decl.prop = 'left';
    decl.value = l;
    return;
  }
  if (prop === 'place-items') {
    const parts = splitTopLevelWhitespace(decl.value);
    const align = parts[0] || decl.value;
    const justify = parts[1] || align;
    decl.cloneBefore({ prop: 'align-items', value: align, important: decl.important });
    decl.cloneBefore({ prop: 'justify-items', value: justify, important: decl.important });
    decl.cloneBefore({ prop: 'justify-content', value: justify, important: decl.important });
    return;
  }
  if (prop === 'place-content') {
    const parts = splitTopLevelWhitespace(decl.value);
    const align = parts[0] || decl.value;
    const justify = parts[1] || align;
    decl.cloneBefore({ prop: 'align-content', value: align, important: decl.important });
    decl.cloneBefore({ prop: 'justify-content', value: justify, important: decl.important });
    return;
  }
  if (prop === 'place-self') {
    const parts = splitTopLevelWhitespace(decl.value);
    const align = parts[0] || decl.value;
    const justify = parts[1] || align;
    decl.cloneBefore({ prop: 'align-self', value: align, important: decl.important });
    decl.cloneBefore({ prop: 'justify-self', value: justify, important: decl.important });
    return;
  }
  void helpers;
}

function getDirectDecls(rule) {
  return (rule.nodes || []).filter((n) => n.type === 'decl');
}

function buildFlexGapFallbackRule(rule, helpers) {
  if (!rule.selector || isInsideKeyframes(rule)) return null;
  let isFlex = false;
  let isWrap = false;
  let direction = 'row';
  let rowGap = null;
  let colGap = null;
  for (const d of getDirectDecls(rule)) {
    const p = d.prop.toLowerCase();
    const v = d.value.trim().toLowerCase();
    if (p === 'display' && (v === 'flex' || v === 'inline-flex')) isFlex = true;
    if (p === 'flex-wrap' && (v === 'wrap' || v === 'wrap-reverse')) isWrap = true;
    if (p === 'flex-direction') direction = v;
    if (p === 'gap') {
      const parts = splitTopLevelWhitespace(d.value);
      rowGap = parts[0] || null;
      colGap = parts[1] || parts[0] || null;
    } else if (p === 'row-gap') {
      rowGap = d.value.trim();
    } else if (p === 'column-gap') {
      colGap = d.value.trim();
    }
  }
  if (!isFlex || isWrap) return null;
  const isCol = direction === 'column' || direction === 'column-reverse';
  const gapVal = isCol ? rowGap : colGap;
  if (!gapVal || /^0(?:px|rem|em|%)?$/i.test(gapVal)) return null;

  const sels = splitTopLevel(rule.selector, ',')
    .map((s) => s.trim())
    .filter((s) => s && !s.includes('::before') && !s.includes('::after') && !s.includes('::backdrop'));
  if (sels.length === 0) return null;

  const fallbackSelectors = sels.map((s) => `html.no-flex-gap ${s} > * + *`).join(', ');
  const fbProp = direction === 'column-reverse' ? 'margin-bottom' : isCol ? 'margin-top' : direction === 'row-reverse' ? 'margin-right' : 'margin-left';
  const fbRule = helpers.rule({ selector: fallbackSelectors });
  const mathFallback = evaluateMathFallback(gapVal);
  if (mathFallback !== gapVal) {
    fbRule.append(helpers.decl({ prop: fbProp, value: mathFallback }));
  }
  fbRule.append(helpers.decl({ prop: fbProp, value: gapVal }));
  return fbRule;
}

export function legacyCssDownlevelPlugin() {
  return {
    postcssPlugin: 'ditya-legacy-css-downlevel',
    Once(root, helpers) {
      const lightRulesToAppend = [];
      const flexGapRulesToInsert = [];

      root.walkRules((rule) => {
        if (!rule.nodes || rule.nodes.length === 0) return;

        // 1. Collect light-dark() values and rewrite to dark default
        const lightDecls = [];
        const declSnapshot = getDirectDecls(rule);

        for (const decl of declSnapshot) {
          if (decl.value && /light-dark\(/i.test(decl.value)) {
            const res = resolveLightDark(decl.value);
            if (res.changed) {
              decl.value = res.darkValue;
              lightDecls.push({
                prop: decl.prop,
                value: res.lightValue,
                important: decl.important,
              });
            }
          }
        }

        // 2. Convert logical properties to physical properties
        const postLogicalSnapshot = getDirectDecls(rule);
        for (const decl of postLogicalSnapshot) {
          convertLogicalDecl(decl, helpers);
        }

        // 3. Emit Chrome 61 fallback before declarations using dvh/svh/lvh or clamp/min/max
        const finalSnapshot = getDirectDecls(rule);
        for (const decl of finalSnapshot) {
          if (!decl.value) continue;
          if (!/\d+(dvh|svh|lvh)\b|\b(clamp|min|max)\(/i.test(decl.value)) continue;
          // Skip custom properties if they don't contain concrete math; still provide fallback on concrete uses
          if (decl.prop.startsWith('--')) continue;
          const fbVal = evaluateMathFallback(decl.value);
          if (fbVal && fbVal !== decl.value) {
            decl.cloneBefore({ prop: decl.prop, value: fbVal, important: decl.important });
          }
        }

        // 4. Queue light-mode overrides for any declarations that used light-dark()
        if (lightDecls.length > 0 && !isInsideKeyframes(rule)) {
          const transformedDecls = lightDecls.flatMap((ld) => {
            const out = [];
            const tempProp = ld.prop.toLowerCase();
            if (SIMPLE_PROP_MAP[tempProp]) {
              out.push({ prop: SIMPLE_PROP_MAP[tempProp], value: ld.value, important: ld.important });
            } else {
              out.push(ld);
            }
            return out;
          });

          const lightSel = scopeLightSelector(rule.selector, 'light');
          const sysSel = scopeLightSelector(rule.selector, 'system');

          const lightRule = helpers.rule({ selector: lightSel });
          for (const d of transformedDecls) {
            lightRule.append(helpers.decl({ prop: d.prop, value: d.value, important: d.important }));
          }
          lightRulesToAppend.push(lightRule);

          const media = helpers.atRule({ name: 'media', params: '(prefers-color-scheme: light)' });
          const sysRule = helpers.rule({ selector: sysSel });
          for (const d of transformedDecls) {
            sysRule.append(helpers.decl({ prop: d.prop, value: d.value, important: d.important }));
          }
          media.append(sysRule);
          lightRulesToAppend.push(media);
        }

        // 5. Queue flex-gap sibling margin fallback
        const fgRule = buildFlexGapFallbackRule(rule, helpers);
        if (fgRule) {
          flexGapRulesToInsert.push({ after: rule, fbRule: fgRule });
        }
      });

      for (const item of flexGapRulesToInsert) {
        if (item.after.parent) {
          item.after.parent.insertAfter(item.after, item.fbRule);
        }
      }
      for (const lr of lightRulesToAppend) {
        root.append(lr);
      }
    },
  };
}

legacyCssDownlevelPlugin.postcss = true;
