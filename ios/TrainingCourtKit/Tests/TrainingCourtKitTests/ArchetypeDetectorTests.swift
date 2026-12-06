import XCTest
@testable import TrainingCourtKit

/// Ported 1:1 from `__tests__/archetype/archetype.utils.test.ts`.
final class ArchetypeDetectorTests: XCTestCase {
    private func detect(_ lines: [String], _ language: BattleLogLanguage = .en) -> String? {
        ArchetypeDetector.determine(log: lines, playerName: "comp0cker", language: language)
    }

    func testPlayingAPokemon() {
        XCTAssertEqual(detect(["comp0cker played Regidrago VSTAR onto his bench"]), "regidrago")
    }

    func testGerman() {
        XCTAssertEqual(detect(["comp0cker hat Ur-Palkia-V auf der Bank zu Ur-Palkia-VSTAR entwickelt."], .de), "palkia-origin")
    }

    func testEvolving() {
        XCTAssertEqual(detect(["- comp0cker evolved into Regidrago VSTAR"]), "regidrago")
    }

    func testNewArchetypes() {
        let cases: [(String, String)] = [
            ("comp0cker evolved Slowpoke to Slowking on the Bench.", "slowking"),
            ("comp0cker played N's Zoroark ex to the Bench.", "zoroark"),
            ("comp0cker evolved Kadabra to Alakazam on the Bench.", "alakazam"),
            ("comp0cker played Dhelmise to the Bench.", "dhelmise"),
            ("comp0cker evolved Buneary to Mega Lopunny ex on the Bench.", "lopunny-mega"),
            ("comp0cker evolved Dwebble to Crustle on the Bench.", "crustle"),
            ("comp0cker evolved Drilbur to Mega Excadrill ex on the Bench.", "excadrill-mega"),
            ("comp0cker evolved Riolu to Mega Lucario ex on the Bench.", "lucario-mega"),
            ("comp0cker evolved Team Rocket's Murkrow to Team Rocket's Honchkrow on the Bench.", "honchkrow"),
            ("comp0cker evolved Carvanha to Mega Sharpedo ex on the Bench.", "sharpedo-mega"),
            ("comp0cker evolved Cynthia's Gabite to Cynthia's Garchomp ex on the Bench.", "garchomp"),
            ("comp0cker evolved Bayleef to Meganium on the Bench.", "meganium"),
            ("comp0cker evolved Marnie's Morgrem to Marnie's Grimmsnarl ex on the Bench.", "grimmsnarl"),
            ("comp0cker played Team Rocket's Mewtwo ex to the Bench.", "mewtwo"),
            ("comp0cker evolved Frogadier to Mega Greninja ex on the Bench.", "greninja-mega"),
            ("comp0cker evolved Frogadier to Greninja ex on the Bench.", "greninja"),
            ("comp0cker evolved Hop's Phantump to Hop's Trevenant on the Bench.", "trevenant"),
            ("comp0cker evolved Staryu to Mega Starmie ex on the Bench.", "starmie-mega"),
            ("comp0cker played Lillie's Clefairy ex to the Bench.", "clefairy"),
            ("comp0cker played Mega Absol ex to the Bench.", "absol-mega"),
            ("comp0cker evolved Kakuna to Beedrill ex on the Bench.", "beedrill"),
            ("comp0cker evolved Trumbeak to Toucannon on the Bench.", "toucannon"),
            ("comp0cker evolved Toxel to Toxtricity on the Bench.", "toxtricity"),
            ("comp0cker evolved Ethan's Quilava to Ethan's Typhlosion on the Bench.", "typhlosion"),
            ("comp0cker evolved Lampent to Mega Chandelure ex on the Bench.", "chandelure-mega"),
            ("comp0cker evolved Steven's Metang to Steven's Metagross ex on the Bench.", "metagross"),
            ("comp0cker played Mega Kangaskhan ex to the Bench.", "kangaskhan-mega"),
            ("comp0cker evolved Electrike to Mega Manectric ex on the Bench.", "manectric-mega"),
            ("comp0cker evolved Ivysaur to Mega Venusaur ex on the Bench.", "venusaur-mega"),
            ("comp0cker evolved Tynamo to Eelektrik on the Bench.", "eelektrik"),
            ("comp0cker played Mega Diancie ex to the Bench.", "diancie-mega"),
            ("comp0cker evolved Yanma to Yanmega ex on the Bench.", "yanmega"),
            ("comp0cker played Mega Darkrai ex to the Bench.", "darkrai-mega"),
            ("comp0cker evolved Minccino to Cinccino ex on the Bench.", "cinccino"),
            ("comp0cker played Mega Rayquaza ex to the Bench.", "rayquaza-mega"),
        ]
        for (line, expected) in cases {
            XCTAssertEqual(detect([line]), expected, line)
        }
    }

    func testRegigigasBeatsRegidrago() {
        XCTAssertEqual(detect(["comp0cker played Regidrago V to the Bench.", "comp0cker played Regigigas V to the Bench."]), "regigigas")
    }

    func testImpidimpAssociation() {
        XCTAssertEqual(detect(["comp0cker played Marnie's Impidimp to the Bench.", "comp0cker evolved Marnie's Morgrem to Marnie's Grimmsnarl ex on the Bench."]), "grimmsnarl,froslass")
    }

    func testRadiantGreninjaAlone() {
        XCTAssertNil(detect(["comp0cker played Radiant Greninja to the Bench."]))
    }

    func testPlainRayquaza() {
        XCTAssertNil(detect(["comp0cker played Rayquaza to the Bench."]))
    }

    func testMegaRayquazaBeatsKangaskhan() {
        let ray = "comp0cker played Mega Rayquaza ex to the Bench."
        let kang = "comp0cker played Mega Kangaskhan ex to the Bench."
        XCTAssertEqual(detect([ray, kang]), "rayquaza-mega")
        XCTAssertEqual(detect([kang, ray]), "rayquaza-mega")
        XCTAssertEqual(detect([kang]), "kangaskhan-mega")
    }

    func testTalonflameDusknoir() {
        let talon = "comp0cker played Talonflame ex to the Bench."
        let dusknoir = "comp0cker played Dusknoir to the Bench."
        let dusclops = "comp0cker played Dusclops to the Bench."
        let duskull = "comp0cker played Duskull to the Bench."
        let kang = "comp0cker played Mega Kangaskhan ex to the Bench."
        let fletchling = "comp0cker played Fletchling to the Bench."
        XCTAssertEqual(detect([talon, duskull]), "talonflame,dusknoir")
        XCTAssertEqual(detect([talon, dusclops]), "talonflame,dusknoir")
        XCTAssertEqual(detect([talon, dusknoir]), "talonflame,dusknoir")
        XCTAssertEqual(detect([dusknoir, talon]), "talonflame,dusknoir")
        XCTAssertEqual(detect([kang, talon, duskull]), "talonflame,dusknoir")
        XCTAssertEqual(detect([kang, talon, dusknoir]), "talonflame,dusknoir")
        XCTAssertNil(detect([duskull]))
        XCTAssertNil(detect([dusclops]))
        XCTAssertNil(detect([dusknoir]))
        XCTAssertNil(detect([talon]))
        XCTAssertNil(detect([fletchling, duskull]))
        XCTAssertEqual(detect([kang, talon]), "kangaskhan-mega")
        XCTAssertEqual(detect([kang, duskull]), "kangaskhan-mega")
    }

    func testOnlyThatPlayersLinesCount() {
        XCTAssertNil(detect(["someoneElse played Mega Rayquaza ex to the Bench."]))
    }
}
