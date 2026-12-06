import Foundation

/// Port of `lib/i18n/battle-log.ts`.
public enum BattleLogLanguage: String, Codable, CaseIterable, Sendable {
    case en, de, es, fr, it
    case ptBR = "pt-br"

    public var displayName: String {
        switch self {
        case .en: return "English"
        case .de: return "Deutsch"
        case .es: return "Español"
        case .fr: return "Français"
        case .it: return "Italiano"
        case .ptBR: return "Português (BR)"
        }
    }

    /// `detectBattleLogLanguage`: same checks in the same order as the web.
    public static func detect(_ log: String) -> BattleLogLanguage? {
        if JS.includes(log, "Setup") { return .en }
        if JS.includes(log, "Vorbereitung") { return .de }
        if JS.includes(log, "Preparación") { return .es }
        if JS.includes(log, "Préparation") { return .fr }
        if JS.includes(log, "Allestimento") { return .it }
        if JS.includes(log, "Preparação") { return .ptBR }
        return nil
    }

    // MARK: BattleLogDetectedStrings

    var aSingle: String {
        switch self {
        case .en: return "one"
        case .de: return "eine"
        case .es: return "una"
        case .fr: return "une carte"
        case .it: return "una"
        case .ptBR: return "uma"
        }
    }

    var benched: String {
        switch self {
        case .en: return "and played it to the Bench"
        case .de: return " auf die Bank gelegt."
        case .es: return " en la Banca."
        case .fr: return "sur le Banc"
        case .it: return " in panchina."
        case .ptBR: return " no Banco."
        }
    }

    var prizeCard: String {
        switch self {
        case .en: return "Prize card"
        case .de: return "Preiskarten aufgenommen"
        case .es: return "cartas de Premio"
        case .fr: return "Récompense"
        case .it: return "carte Premio"
        case .ptBR: return "carta de Prêmio"
        }
    }

    public var setup: String {
        switch self {
        case .en: return "Setup"
        case .de: return "Vorbereitung"
        case .es: return "Preparación"
        case .fr: return "Mise en place"
        case .it: return "Allestimento"
        case .ptBR: return "Preparação"
        }
    }

    var took: String {
        switch self {
        case .en: return "took"
        case .de: return "hat"
        case .es: return "tomó"
        case .fr: return "a récupéré"
        case .it: return "ha preso"
        case .ptBR: return "pegou"
        }
    }

    // MARK: Line parsers

    private static let setupRegex: [BattleLogLanguage: NSRegularExpression] = [
        .en: JS.regex("(.*) drew 7 cards for the opening hand"),
        .es: JS.regex("(.*) robó 7 cartas de la mano inicial"),
        .de: JS.regex("(.*) hat für die Starthand 7 Karten gezogen"),
        .fr: JS.regex("(.*) a pioché 7 cartes pour sa main de départ"),
        .it: JS.regex("(.*) ha pescato 7 carte come mano d’apertura"),
        .ptBR: JS.regex("(.*) comprou 7 cartas para a mão inicial"),
    ]

    /// `getPlayerNameFromSetup`
    func playerNameFromSetup(_ line: String) -> String? {
        JS.firstGroup(Self.setupRegex[self]!, in: line)
    }

    private static let turnPrefix = JS.regex(#"^Turn #\s*\d+\s*-\s*"#, caseInsensitive: true)
    private static let dashPrefix = JS.regex(#"^-\s*"#)
    private static let turnRegex: [BattleLogLanguage: NSRegularExpression] = [
        .en: JS.regex("^(.*)'s Turn$", caseInsensitive: true),
        .es: JS.regex("^Turno de (.*)$", caseInsensitive: true),
        .de: JS.regex("^Zug von (.*)$", caseInsensitive: true),
        .fr: JS.regex("^Tour de (.*)$", caseInsensitive: true),
        .it: JS.regex("^Turno di (.*)$", caseInsensitive: true),
        .ptBR: JS.regex("^Turno de (.*)$", caseInsensitive: true),
    ]

    /// `getPlayerNameFromTurnLine`. Returns nil where the JS result would be falsy.
    func playerNameFromTurnLine(_ line: String) -> String? {
        var normalized = JS.replaceFirst(Self.turnPrefix, in: line)
        normalized = JS.replaceFirst(Self.dashPrefix, in: normalized)
        normalized = JS.trim(normalized)
        guard let name = JS.firstGroup(Self.turnRegex[self]!, in: normalized), !name.isEmpty else { return nil }
        return name
    }

    private static let winnerRegex: [BattleLogLanguage: NSRegularExpression] = [
        .en: JS.regex(#"\. (.*) wins\."#),
        .es: JS.regex(#"\. (.*) ganó\."#),
        .de: JS.regex(#"\. (.*) hat gewonnen\."#),
        .fr: JS.regex(#"\. (.*) gagne\."#),
        .it: JS.regex(#"\. (.*) ha vinto\."#),
        .ptBR: JS.regex(#"\. (.*) venceu\."#),
    ]

    /// `determineWinnerFromLine`. Returns nil where the JS result would be falsy.
    func winnerFromLine(_ line: String) -> String? {
        guard let winner = JS.firstGroup(Self.winnerRegex[self]!, in: line), !winner.isEmpty else { return nil }
        return winner
    }

    private static let prizeCountRegex: [BattleLogLanguage: NSRegularExpression] = [
        .en: JS.regex("took ([0-9])"),
        .es: JS.regex("tomó ([0-9])"),
        .fr: JS.regex("récupéré ([0-9])"),
        .de: JS.regex("hat ([0-9])"),
        .it: JS.regex("preso ([0-9])"),
        .ptBR: JS.regex("pegou ([0-9])"),
    ]

    /// `getPrizesTakenFromLine`
    func prizesTaken(fromLine line: String) -> Int {
        let single: String
        switch self {
        case .en: single = "took a Prize card"
        case .es: single = "tomó una carta de Premio"
        case .fr: single = "\(took) \(aSingle) \(prizeCard)"
        case .de: single = "hat eine Preiskarten aufgenommen"
        case .it: single = "ha preso una carta Premio"
        case .ptBR: single = "pegou uma carta de Prêmio"
        }
        if JS.includes(line, single) { return 1 }
        // `line.match(/took ([0-9])/g)?.[0].split(' ')[1]`, then parseInt
        guard let match = JS.firstMatch(Self.prizeCountRegex[self]!, in: line) else { return 0 }
        let parts = match.split(separator: " ", omittingEmptySubsequences: false)
        guard parts.count > 1, let value = Int(parts[1]) else { return 0 }
        return value
    }

    /// `getIfLineCouldContainArchetype`
    func lineCouldContainArchetype(_ line: String, playerName: String) -> Bool {
        archetypeLineMatcher(playerName: playerName)(line)
    }

    /// Same checks as `getIfLineCouldContainArchetype`, with the player's strings built once.
    func archetypeLineMatcher(playerName p: String) -> (String) -> Bool {
        let benched = self.benched
        switch self {
        case .en:
            let attached = "\(p) attached", played = "\(p) played ", drew = "\(p) drew ", evolved = "\(p) evolved ", owns = "\(p)'s "
            return { line in
                let has = { (s: String) in JS.includes(line, s) }
                return has(attached) || has(played) || (has(drew) && has(benched)) || has(evolved)
                    || (has(owns) && (has("was Knocked Out") || (has(" used") && !has("damage"))))
            }
        case .es:
            let put = "\(p) puso en juego a"
            return { JS.includes($0, put) && JS.includes($0, benched) }
        case .de:
            let hat = "\(p) hat"
            return { line in
                let has = { (s: String) in JS.includes(line, s) }
                return (has(p) && has(" auf der Bank zu ") && has("entwickelt")) || (has(hat) && has(benched))
            }
        case .fr:
            let played = "\(p) a joué", used = " de \(p) a utilisé "
            return { (JS.includes($0, played) && JS.includes($0, benched)) || JS.includes($0, used) }
        case .it:
            let drew = "\(p) ha pescato e giocato"
            return { JS.includes($0, drew) && JS.includes($0, benched) }
        case .ptBR:
            let played = "\(p) jogou", evolved = "\(p) evoluiu", used = "\(p) usou", of = "\(p) de "
            return { line in
                let has = { (s: String) in JS.includes(line, s) }
                return (has(played) && has(benched)) || has(evolved) || (has(used) && !has("dano"))
                    || (has(of) && has("foi Nocauteado"))
            }
        }
    }
}
