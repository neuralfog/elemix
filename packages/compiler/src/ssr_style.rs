pub fn resolve_css(expr: &str, source: &str) -> Option<String> {
    let expr = expr.trim();
    if let Some(inner) = backtick_inner(expr) {
        return Some(inner);
    }
    if is_ident(expr) {
        return const_template(expr, source);
    }
    None
}

fn is_ident(s: &str) -> bool {
    let mut chars = s.chars();
    matches!(chars.next(), Some(c) if c == '_' || c == '$' || c.is_ascii_alphabetic())
        && chars.all(|c| c == '_' || c == '$' || c.is_ascii_alphanumeric())
}

fn backtick_inner(s: &str) -> Option<String> {
    let mut chars = s.char_indices();
    if chars.next()?.1 != '`' {
        return None;
    }
    let mut prev_dollar = false;
    while let Some((i, c)) = chars.next() {
        match c {
            '\\' => {
                chars.next();
                prev_dollar = false;
            }
            '`' => return Some(s[1..i].to_string()),
            '{' if prev_dollar => return None,
            _ => prev_dollar = c == '$',
        }
    }
    None
}

fn const_template(id: &str, source: &str) -> Option<String> {
    for kw in ["const", "let", "var"] {
        let needle = format!("{kw} {id}");
        let mut from = 0;
        while let Some(rel) = source[from..].find(&needle) {
            let at = from + rel;
            let boundary = source[..at]
                .chars()
                .next_back()
                .is_none_or(|c| !(c == '_' || c == '$' || c.is_ascii_alphanumeric()));
            let rest = source[at + needle.len()..].trim_start();
            if boundary {
                if let Some(eq) = rest.strip_prefix('=') {
                    if let Some(inner) = backtick_inner(eq.trim_start()) {
                        return Some(inner);
                    }
                }
            }
            from = at + needle.len();
        }
    }
    None
}

const TIGHT_BEFORE: &[char] = &['{', '}', ';', ',', ':', '>'];
const TIGHT_AFTER: &[char] = &['{', '}', ';', ','];

pub fn minify_css(css: &str) -> String {
    let chars: Vec<char> = css.chars().collect();
    let n = chars.len();
    let mut out = String::with_capacity(css.len());
    let mut i = 0;
    while i < n {
        let c = chars[i];
        if c == '"' || c == '\'' {
            out.push(c);
            i += 1;
            while i < n && chars[i] != c {
                if chars[i] == '\\' && i + 1 < n {
                    out.push(chars[i]);
                    i += 1;
                }
                out.push(chars[i]);
                i += 1;
            }
            if i < n {
                out.push(chars[i]);
                i += 1;
            }
            continue;
        }
        if c == '/' && i + 1 < n && chars[i + 1] == '*' {
            i += 2;
            while i + 1 < n && !(chars[i] == '*' && chars[i + 1] == '/') {
                i += 1;
            }
            i += 2;
            continue;
        }
        if c.is_whitespace() {
            let mut j = i;
            while j < n && chars[j].is_whitespace() {
                j += 1;
            }
            let prev = out.chars().next_back();
            let next = chars.get(j).copied();
            let drop = prev.is_none_or(|p| TIGHT_BEFORE.contains(&p))
                || next.is_none_or(|x| TIGHT_AFTER.contains(&x));
            if !drop {
                out.push(' ');
            }
            i = j;
            continue;
        }
        out.push(c);
        i += 1;
    }
    out
}

pub fn css_body(values: &[String], source: &str, minify: bool) -> String {
    values
        .iter()
        .flat_map(|v| array_items(v).unwrap_or_else(|| vec![v.trim().to_string()]))
        .map(|item| {
            if minify {
                if let Some(css) = resolve_css(&item, source) {
                    return crate::template::parse::esc_tpl(&minify_css(&css));
                }
            }
            if is_string_literal(&item) || (is_ident(&item) && const_string(&item, source)) {
                format!("${{{item}}}")
            } else {
                format!("${{$__ssrCss({item})}}")
            }
        })
        .collect()
}

fn array_items(expr: &str) -> Option<Vec<String>> {
    let inner = expr.trim().strip_prefix('[')?.strip_suffix(']')?;
    let mut items = Vec::new();
    let mut depth = 0i32;
    let mut quote: Option<char> = None;
    let mut start = 0;
    let mut chars = inner.char_indices();
    while let Some((i, c)) = chars.next() {
        match quote {
            Some(q) => match c {
                '\\' => {
                    chars.next();
                }
                _ if c == q => quote = None,
                _ => {}
            },
            None => match c {
                '\'' | '"' | '`' => quote = Some(c),
                '(' | '[' | '{' => depth += 1,
                ')' | ']' | '}' => depth -= 1,
                ',' if depth == 0 => {
                    items.push(inner[start..i].trim().to_string());
                    start = i + 1;
                }
                _ => {}
            },
        }
    }
    if depth != 0 || quote.is_some() {
        return None;
    }
    items.push(inner[start..].trim().to_string());
    items.retain(|s| !s.is_empty());
    Some(items)
}

fn is_string_literal(s: &str) -> bool {
    let s = s.trim();
    let Some(first) = s.chars().next() else {
        return false;
    };
    if !matches!(first, '\'' | '"' | '`') || s.len() < 2 || !s.ends_with(first) {
        return false;
    }
    let inner = &s[1..s.len() - 1];
    let mut escaped = false;
    for c in inner.chars() {
        if escaped {
            escaped = false;
        } else if c == '\\' {
            escaped = true;
        } else if c == first {
            return false;
        }
    }
    first != '`' || !inner.contains("${")
}

fn const_string(id: &str, source: &str) -> bool {
    let needle = format!("const {id}");
    let mut from = 0;
    while let Some(rel) = source[from..].find(&needle) {
        let at = from + rel;
        from = at + needle.len();
        let boundary = source[..at]
            .chars()
            .next_back()
            .is_none_or(|c| !(c == '_' || c == '$' || c.is_ascii_alphanumeric()));
        let rest = &source[from..];
        let Some(eq) = rest.trim_start().strip_prefix('=') else {
            continue;
        };
        let value = eq.trim_start();
        let Some(len) = literal_len(value) else {
            continue;
        };
        let after = value[len..].trim_start_matches([' ', '\t']);
        let ends = after.is_empty() || after.starts_with([';', '\n', '\r']);
        if boundary && ends && is_string_literal(&value[..len]) {
            return true;
        }
    }
    false
}

fn literal_len(s: &str) -> Option<usize> {
    let mut chars = s.char_indices();
    let (_, q) = chars.next()?;
    if !matches!(q, '\'' | '"' | '`') {
        return None;
    }
    while let Some((i, c)) = chars.next() {
        if c == '\\' {
            chars.next();
        } else if c == q {
            return Some(i + 1);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn collapses_authoring_whitespace_and_tightens_structure() {
        let css = "\n    .card {\n        padding: 24px;\n        color: #fff;\n    }\n";
        assert_eq!(minify_css(css), ".card{padding:24px;color:#fff;}");
    }

    #[test]
    fn drops_comments() {
        assert_eq!(minify_css("a { /* hi */ color: red }"), "a{color:red}");
    }

    #[test]
    fn keeps_significant_space_between_values_and_in_selectors() {
        assert_eq!(
            minify_css("div  >  p { border: 1px  solid  red }"),
            "div >p{border:1px solid red}"
        );
        assert_eq!(minify_css("ul   li { color: red }"), "ul li{color:red}");
    }

    #[test]
    fn preserves_whitespace_inside_strings() {
        assert_eq!(
            minify_css("a::after { content: \"a   b\" }"),
            "a::after{content:\"a   b\"}"
        );
    }

    #[test]
    fn resolves_inline_and_const_literals_but_not_dynamic() {
        assert_eq!(
            resolve_css("`a { color: red }`", "").as_deref(),
            Some("a { color: red }")
        );
        assert_eq!(
            resolve_css("css", "const css = `b { color: blue }`;").as_deref(),
            Some("b { color: blue }")
        );
        assert_eq!(resolve_css("css", "const css = `x ${y}`;"), None);
        assert_eq!(resolve_css("makeStyles()", ""), None);
    }
}
