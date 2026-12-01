import Foundation

/// One part of an ordered archetype entry: a required name, or alternatives
/// where the first name is the returned label.
public enum PokemonToFindPart: Sendable, Equatable {
    case name(String)
    case anyOf([String])

    var label: String {
        switch self {
        case .name(let n): return n
        case .anyOf(let names): return names[0]
        }
    }
}

/// One entry of the ordered first-match list (`PokemonToFindEntry` on the web).
public enum PokemonToFindEntry: Sendable, Equatable {
    /// A single name that must appear.
    case single(String)
    /// Every part must appear; the label is the parts' labels joined with ",".
    case all([PokemonToFindPart])
}

/// Port of `lib/i18n/pokemon.ts` + `components/archetype/utils/archetype.utils.ts`.
///
/// This is intentionally the same ordered, first-match detector the web uses: no
/// scoring, no weighting. Keep `pokemonToFind` in the same order as the web list.
public enum ArchetypeDetector {
    struct PokemonStrings {
        let charizard, chienPao, dialgaOrigin, dragapult, palkiaOrigin, ragingBolt, snorlax: String

        /// Entries in the same key order as the web object (used by `getEnglishPokemon`).
        var entries: [(key: String, value: String)] {
            [("charizard", charizard), ("chien_pao", chienPao), ("dialga_origin", dialgaOrigin),
             ("dragapult", dragapult), ("palkia_origin", palkiaOrigin), ("raging_bolt", ragingBolt),
             ("snorlax", snorlax)]
        }
    }

    static func strings(_ language: BattleLogLanguage) -> PokemonStrings {
        switch language {
        case .en:
            return .init(charizard: "charizard", chienPao: "chien-pao", dialgaOrigin: "origin forme dialga", dragapult: "dragapult", palkiaOrigin: "origin forme palkia", ragingBolt: "raging bolt", snorlax: "snorlax")
        case .de:
            return .init(charizard: "glurak", chienPao: "baojian", dialgaOrigin: "ur-dialga", dragapult: "katapuldra", palkiaOrigin: "ur-palkia", ragingBolt: "furienblitz", snorlax: "relaxo")
        case .es:
            return .init(charizard: "charizard", chienPao: "chien-pao", dialgaOrigin: "dialga origen", dragapult: "dragapult", palkiaOrigin: "palkia origen", ragingBolt: "electrofuria", snorlax: "snorlax")
        case .fr:
            return .init(charizard: "dracaufeu", chienPao: "baojian", dialgaOrigin: "dialga forme originelle", dragapult: "lanssorien", palkiaOrigin: "palkia forme originelle", ragingBolt: "ire-foudre", snorlax: "ronflex")
        case .it:
            return .init(charizard: "charizard", chienPao: "chien-pao", dialgaOrigin: "origin forme dialga", dragapult: "dragapult", palkiaOrigin: "origin forme palkia", ragingBolt: "furiatonante", snorlax: "snorlax")
        case .ptBR:
            return .init(charizard: "charizard", chienPao: "chien-pao", dialgaOrigin: "Dialga Forma Origem", dragapult: "dragapult", palkiaOrigin: "Palkia Forma Origem", ragingBolt: "Raio Furioso", snorlax: "snorlax")
        }
    }

    /// `getEnglishPokemon`
    static func englishPokemon(_ name: String?, _ language: BattleLogLanguage) -> String? {
        guard let name else { return nil }
        if let entry = strings(language).entries.first(where: { $0.value == name }) {
            return entry.key.replacingOccurrences(of: "_", with: "-")
        }
        return name.replacingOccurrences(of: " ", with: "-")
    }

    /// `getPokemonToFind` — ordered; the first entry that matches wins.
    public static func pokemonToFind(_ language: BattleLogLanguage) -> [PokemonToFindEntry] {
        cachedLists[language]!
    }

    private static let cachedLists: [BattleLogLanguage: [PokemonToFindEntry]] = Dictionary(
        uniqueKeysWithValues: BattleLogLanguage.allCases.map { ($0, buildPokemonToFind($0)) }
    )

    private static func buildPokemonToFind(_ language: BattleLogLanguage) -> [PokemonToFindEntry] {
        let s = strings(language)
        let names: [Any] = [
            // niche unplayed decks that have priority over the others for some reason
            "gouging fire", "cinderace", "klawf",
            // surging sparks
            "ceruledge",
            // current decks, in Limitless Standard deck list order (Nov 2026)
            PokemonToFindEntry.all([.name("talonflame"), .anyOf(["dusknoir", "dusclops", "duskull"])]),
            "slowking", "n's zoroark", "alakazam", "dhelmise", "mega lopunny", "crustle",
            "mega excadrill", "mega lucario", "honchkrow", "mega sharpedo", "garchomp", "meganium",
            "grimmsnarl", "team rocket's mewtwo",
            // mega greninja has to come before 'greninja ex'
            "mega greninja", "greninja ex",
            "trevenant", "mega starmie", "clefairy", "mega absol", "beedrill", "toucannon",
            "toxtricity", "typhlosion", "mega chandelure", "metagross",
            // Mega Rayquaza goes before Mega Kangaskhan
            "mega rayquaza", "mega kangaskhan",
            "mega manectric", "mega venusaur", "eelektrik", "mega diancie", "yanmega",
            "mega darkrai", "cinccino",
            // tier one as of 2024
            "miraidon", s.snorlax, "roaring moon", "banette", "raging bolt", "lugia", s.chienPao,
            "gardevoir", s.dragapult, "iron thorns",
            // tier two and below
            "regigigas", "regidrago", s.charizard, "gholdengo", s.palkiaOrigin, "hisuian zoroark",
            "terapagos", "giratina", "arceus", "comfey", "entei", "great tusk", "iron hands",
            "joltik", "lunatone",
            // rogue
            "mimikyu", "flamigo", "aegislash", "toedscruel", "conkeldurr", "incineroar",
            "bloodmoon ursaluna", s.dialgaOrigin, "venusaur", "espathra", "kingdra", "venomoth",
            "tinkaton", "tsareena", "hydrapple", "okidogi", "blissey",
            // surging sparks rogue
            "tatsugiri", "archaludon",
            // secondary
            "iron valiant", "ogerpon", "pidgeot", "flutter mane", "sneasler",
        ]
        return names.map { item in
            if let entry = item as? PokemonToFindEntry { return entry }
            return .single(item as! String)
        }
    }

    /// `pngMap`: archetype label -> sprite name.
    static let pngMap: [(String, String)] = [
        ("bloodmoon ursaluna", "ursaluna-bloodmoon"),
        ("origin forme dialga", "dialga-origin"),
        ("origin forme palkia", "palkia-origin"),
        ("hisuian zoroark", "zoroark-hisui"),
        ("n's zoroark", "zoroark"),
        ("mega lopunny", "lopunny-mega"),
        ("mega excadrill", "excadrill-mega"),
        ("mega lucario", "lucario-mega"),
        ("mega sharpedo", "sharpedo-mega"),
        ("mega starmie", "starmie-mega"),
        ("mega absol", "absol-mega"),
        ("team rocket's mewtwo", "mewtwo"),
        ("greninja ex", "greninja"),
        ("mega greninja", "greninja-mega"),
        ("mega chandelure", "chandelure-mega"),
        ("mega kangaskhan", "kangaskhan-mega"),
        ("mega manectric", "manectric-mega"),
        ("mega venusaur", "venusaur-mega"),
        ("mega diancie", "diancie-mega"),
        ("mega darkrai", "darkrai-mega"),
        ("mega rayquaza", "rayquaza-mega"),
    ]

    /// `associatedPokemon`: a card that implies a deck. Checked in order; overrides the list match.
    static let associatedPokemon: [(association: String, deck: String)] = [
        ("charmander", "charizard"),
        ("dreepy", "dragapult"),
        ("frigibax", "chien-pao"),
        ("ralts", "gardevoir"),
        ("shuppet", "banette"),
        ("applin", "dipplin"),
        ("joltik", "joltik"),
        ("venonat", "venomoth"),
        ("impidimp", "grimmsnarl,froslass"),
        ("raging-bolt", "raging-bolt,ogerpon"),
        ("tarountula", "spidops,mewtwo"),
        ("cyndaquil", "typhlosion"),
        ("flareon", "flareon"),
        ("gimmeghoul", "gholdengo"),
        ("toedscool", "toedscruel"),
        ("zorua", "zoroark"),
        ("ceruledge", "ceruledge"),
        ("chansey", "blissey"),
        ("girafarig", "milotic,girafarig"),
        ("jellicent", "gardevoir,jellicent"),
    ]

    /// `determineArchetype`
    public static func determine(log: [String], playerName: String, language: BattleLogLanguage) -> String? {
        let matcher = language.archetypeLineMatcher(playerName: playerName)
        let drawnCardsLines = log.filter(matcher).map { $0.lowercased() }

        func logHas(_ needle: String) -> Bool {
            let n = needle.lowercased()
            return drawnCardsLines.contains { JS.includes($0, n) }
        }
        func partMatches(_ part: PokemonToFindPart) -> Bool {
            switch part {
            case .name(let n): return logHas(n)
            case .anyOf(let names): return names.contains(where: logHas)
            }
        }

        var archetype: String?
        for entry in pokemonToFind(language) {
            switch entry {
            case .single(let name):
                if logHas(name) { archetype = name }
            case .all(let parts):
                if parts.allSatisfy(partMatches) { archetype = parts.map(\.label).joined(separator: ",") }
            }
            if archetype != nil { break }
        }

        if let associated = associatedPokemon.first(where: { logHas($0.association) })?.deck {
            archetype = associated
        }

        if let archetype, let mapped = pngMap.first(where: { $0.0 == archetype.lowercased() }) {
            return mapped.1
        }

        return englishPokemon(archetype, language)
    }
}
