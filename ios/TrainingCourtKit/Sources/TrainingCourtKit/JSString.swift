import Foundation

/// Small helpers that mirror the JavaScript string semantics the web parser relies on,
/// so the Swift port behaves the same on the same input.
enum JS {
    /// `String.prototype.includes`, compared on raw code points (no Unicode canonical equivalence).
    static func includes(_ haystack: String, _ needle: String) -> Bool {
        if needle.isEmpty { return true }
        var h = haystack
        var n = needle
        return h.withUTF8 { hb in
            n.withUTF8 { nb in
                guard hb.count >= nb.count else { return false }
                return memmem(hb.baseAddress!, hb.count, nb.baseAddress!, nb.count) != nil
            }
        }
    }

    /// `String.prototype.split('\n')`, splitting on the scalar so CRLF lines keep their `\r` like JS.
    static func splitLines(_ text: String) -> [String] {
        text.unicodeScalars
            .split(separator: "\n", omittingEmptySubsequences: false)
            .map { String(String.UnicodeScalarView($0)) }
    }

    private static let trimSet: CharacterSet = {
        var set = CharacterSet.whitespacesAndNewlines
        set.insert(charactersIn: "\u{FEFF}")
        return set
    }()

    /// `String.prototype.trim`.
    static func trim(_ s: String) -> String {
        var scalars = Substring(s).unicodeScalars
        while let first = scalars.first, trimSet.contains(first) { scalars.removeFirst() }
        while let last = scalars.last, trimSet.contains(last) { scalars.removeLast() }
        return String(String.UnicodeScalarView(scalars))
    }

    /// Value of capture group 1 of the first match, like `regex.exec(line)?.[1]`.
    static func firstGroup(_ regex: NSRegularExpression, in s: String) -> String? {
        let range = NSRange(s.startIndex..<s.endIndex, in: s)
        guard let match = regex.firstMatch(in: s, options: [], range: range),
              match.numberOfRanges > 1,
              let group = Range(match.range(at: 1), in: s) else { return nil }
        return String(s[group])
    }

    /// Full text of the first match, like `line.match(/.../g)?.[0]`.
    static func firstMatch(_ regex: NSRegularExpression, in s: String) -> String? {
        let range = NSRange(s.startIndex..<s.endIndex, in: s)
        guard let match = regex.firstMatch(in: s, options: [], range: range),
              let whole = Range(match.range, in: s) else { return nil }
        return String(s[whole])
    }

    /// `s.replace(regex, '')` (first match only, no `g` flag).
    static func replaceFirst(_ regex: NSRegularExpression, in s: String) -> String {
        let range = NSRange(s.startIndex..<s.endIndex, in: s)
        guard let match = regex.firstMatch(in: s, options: [], range: range),
              let whole = Range(match.range, in: s) else { return s }
        var copy = s
        copy.replaceSubrange(whole, with: "")
        return copy
    }

    static func regex(_ pattern: String, caseInsensitive: Bool = false) -> NSRegularExpression {
        // Patterns are compile-time constants; a failure here is a programming error.
        try! NSRegularExpression(pattern: pattern, options: caseInsensitive ? [.caseInsensitive] : [])
    }
}

/// Port of `lib/ptcgl-username.ts`.
public enum PTCGLUsername {
    public static func normalize(_ name: String?) -> String {
        guard let name else { return "" }
        return JS.trim(name).lowercased()
    }

    public static func same(_ a: String?, _ b: String?) -> Bool {
        let na = normalize(a)
        return !na.isEmpty && na == normalize(b)
    }
}
