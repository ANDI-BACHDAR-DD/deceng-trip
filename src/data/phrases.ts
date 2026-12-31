import type { Language } from "./places";

export type Topic = "help" | "health" | "way" | "food" | "talk" | "office";
export const TOPICS: readonly { id: Topic; name: string }[] = [{ id: "help", name: "Emergency" }, { id: "health", name: "Pharmacy" }, { id: "way", name: "Transport" }, { id: "food", name: "Food" }, { id: "talk", name: "Basics" }, { id: "office", name: "Arriving" }];
type Said = readonly [text: string, hint: string];
/** The same sentence in each language. The second part says how to read it: in capitals where the stress lies. */
export type Phrase = { topic: Topic; en: Said; id: Said; de: Said; gsw?: string; ja: Said };

export const PHRASES: readonly Phrase[] = [
  { topic: "help", en: ["Help!", "help"], id: ["Tolong!", "TOH-long"], de: ["Hilfe!", "HIL-fuh"], gsw: "Hilfe!", ja: ["助けて！", "tas-KE-te"] },
  { topic: "help", en: ["Please call an ambulance.", "pliis kol en EM-byu-lens"], id: ["Tolong panggilkan ambulans.", "TOH-long pang-GEEL-kan am-boo-LANS"], de: ["Rufen Sie bitte einen Krankenwagen.", "ROO-fen zee BIT-uh EYE-nen KRUNG-ken-vah-gen"], gsw: "Chönd Si bitte d Ambulanz rüefe?", ja: ["救急車を呼んでください。", "kyuu-kyuu-sha o yonde kudasai"] },
  { topic: "help", en: ["Call the police, please.", "kol the po-LIIS, pliis"], id: ["Tolong panggil polisi.", "TOH-long PANG-geel poh-LEE-see"], de: ["Rufen Sie bitte die Polizei.", "ROO-fen zee BIT-uh dee po-lee-TSIGH"], gsw: "Rüefed Si bitte d Polizei.", ja: ["警察を呼んでください。", "keisatsu o yonde kudasai"] },
  { topic: "help", en: ["I need a doctor.", "ai niid e DOK-ter"], id: ["Saya butuh dokter.", "SAH-ya BOO-tooh DOK-ter"], de: ["Ich brauche einen Arzt.", "ikh BROW-khuh EYE-nen ARTST"], gsw: "Ich bruuche en Arzt.", ja: ["医者が必要です。", "isha ga hitsuyoo desu"] },
  { topic: "help", en: ["Somebody is hurt.", "SAM-ba-di is hert"], id: ["Ada yang terluka.", "AH-da yang ter-LOO-ka"], de: ["Jemand ist verletzt.", "YAY-munt ist fer-LETST"], gsw: "Öpper isch verletzt.", ja: ["けが人がいます。", "keganin ga imasu"] },
  { topic: "help", en: ["I have lost my passport.", "ai hev lost mai PAS-port"], id: ["Paspor saya hilang.", "PAS-por SAH-ya HEE-lang"], de: ["Ich habe meinen Pass verloren.", "ikh HAH-buh MY-nen PUSS fer-LOR-en"], gsw: "Ich ha min Pass verlore.", ja: ["パスポートをなくしました。", "pasupooto o nakushimashita"] },
  { topic: "help", en: ["Where is the nearest hospital?", "wer is the NII-rest HOS-pi-tel"], id: ["Di mana rumah sakit terdekat?", "dee MAH-na ROO-mah SAH-kit ter-de-KAT"], de: ["Wo ist das nächste Spital?", "voh ist dus NEKH-stuh shpi-TAHL"], gsw: "Wo isch s nächschte Spital?", ja: ["一番近い病院はどこですか。", "ichiban chikai byooin wa doko desu ka"] },
  { topic: "health", en: ["Where is a pharmacy?", "wer is e FAR-ma-si"], id: ["Di mana ada apotek?", "dee MAH-na AH-da ah-poh-TEK"], de: ["Wo ist eine Apotheke?", "voh ist EYE-nuh a-po-TAY-kuh"], gsw: "Wo hät s en Apothek?", ja: ["薬局はどこですか。", "yakkyoku wa doko desu ka"] },
  { topic: "health", en: ["I am allergic to this.", "ai em a-LER-jik tu this"], id: ["Saya alergi terhadap ini.", "SAH-ya ah-ler-GEE ter-HAH-dap EE-nee"], de: ["Ich bin allergisch dagegen.", "ikh bin a-LER-gish da-GAY-gen"], gsw: "Ich bin allergisch uf das.", ja: ["これにアレルギーがあります。", "kore ni arerugii ga arimasu"] },
  { topic: "health", en: ["I have a fever and a cough.", "ai hev e FII-ver en e kof"], id: ["Saya demam dan batuk.", "SAH-ya de-MAM dan BAH-took"], de: ["Ich habe Fieber und Husten.", "ikh HAH-buh FEE-ber oont HOOS-ten"], gsw: "Ich ha Fieber und Hueschte.", ja: ["熱と咳があります。", "netsu to seki ga arimasu"] },
  { topic: "health", en: ["I take this medicine.", "ai teik this MED-sin"], id: ["Saya minum obat ini.", "SAH-ya MEE-noom OH-bat EE-nee"], de: ["Ich nehme dieses Medikament.", "ikh NAY-muh DEE-zes may-di-ka-MENT"], gsw: "Ich nime das Medikament.", ja: ["この薬を飲んでいます。", "kono kusuri o nonde imasu"] },
  { topic: "way", en: ["Where is the station?", "wer is the STEI-syen"], id: ["Di mana stasiunnya?", "dee MAH-na sta-see-OON-nya"], de: ["Wo ist der Bahnhof?", "voh ist dair BAHN-hohf"], gsw: "Wo isch de Bahnhof?", ja: ["駅はどこですか。", "eki wa doko desu ka"] },
  { topic: "way", en: ["Does this train go to Zurich?", "das this trein gou tu ZUU-rik"], id: ["Apakah kereta ini ke Yogyakarta?", "AH-pa-kah ke-RAY-ta EE-nee ke jog-ja-KAR-ta"], de: ["Fährt dieser Zug nach Zürich?", "fairt DEE-zer tsook nahkh TSUE-rikh"], gsw: "Fahrt dä Zug uf Züri?", ja: ["この電車は東京に行きますか。", "kono densha wa Tookyoo ni ikimasu ka"] },
  { topic: "way", en: ["One ticket, please.", "wan TI-ket, pliis"], id: ["Satu tiket, tolong.", "SAH-too TEE-ket, TOH-long"], de: ["Ein Billett, bitte.", "eyn bil-YET, BIT-uh"], gsw: "Es Billett, bitte.", ja: ["切符を一枚ください。", "kippu o ichimai kudasai"] },
  { topic: "way", en: ["Which platform?", "wic PLET-form"], id: ["Peron berapa?", "peh-RON be-RAH-pa"], de: ["Welches Gleis?", "VEL-khes glyss"], gsw: "Weles Gleis?", ja: ["何番線ですか。", "nanbansen desu ka"] },
  { topic: "way", en: ["Please take me to this address.", "pliis teik mi tu this e-DRES"], id: ["Tolong antar saya ke alamat ini.", "TOH-long AN-tar SAH-ya ke ah-LAH-mat EE-nee"], de: ["Bitte fahren Sie mich zu dieser Adresse.", "BIT-uh FAH-ren zee mikh tsoo DEE-zer a-DRES-uh"], gsw: "Bitte fahred Si mich a die Adrässe.", ja: ["この住所までお願いします。", "kono juusho made onegai shimasu"] },
  { topic: "food", en: ["Water, please.", "WO-ter, pliis"], id: ["Minta air putih.", "MIN-ta AH-eer POO-teeh"], de: ["Ein Wasser, bitte.", "eyn VUSS-er, BIT-uh"], gsw: "Es Wasser, bitte.", ja: ["お水をください。", "omizu o kudasai"] },
  { topic: "food", en: ["Is there pork in it?", "is ther pork in it"], id: ["Apakah ini mengandung babi?", "AH-pa-kah EE-nee me-NGAN-doong BAH-bee"], de: ["Ist da Schweinefleisch drin?", "ist dah SHVY-nuh-flysh drin"], gsw: "Hät s da Schwiinigs drin?", ja: ["豚肉が入っていますか。", "butaniku ga haitte imasu ka"] },
  { topic: "food", en: ["The bill, please. Separately.", "the bil, pliis. SEP-ret-li"], id: ["Minta bonnya, bayar sendiri-sendiri.", "MIN-ta BON-nya, BAH-yar sen-DEE-ree sen-DEE-ree"], de: ["Die Rechnung, bitte. Getrennt.", "dee REKH-noong, BIT-uh. guh-TRENT"], gsw: "Zahle bitte. Trännt.", ja: ["お会計を別々にお願いします。", "okaikei o betsubetsu ni onegai shimasu"] },
  { topic: "talk", en: ["Good day.", "gud dei"], id: ["Selamat siang.", "se-LAH-mat SEE-ang"], de: ["Guten Tag.", "GOO-ten tahk"], gsw: "Grüezi.", ja: ["こんにちは。", "kon-nichi-wa"] },
  { topic: "talk", en: ["Thank you very much.", "thengk yu VE-ri mac"], id: ["Terima kasih banyak.", "te-REE-ma KAH-seeh BAH-nyak"], de: ["Vielen Dank.", "FEE-len dungk"], gsw: "Merci vilmal.", ja: ["ありがとうございます。", "arigatoo gozaimasu"] },
  { topic: "talk", en: ["Excuse me.", "eks-KYUS mi"], id: ["Permisi.", "per-MEE-see"], de: ["Entschuldigung.", "ent-SHOOL-di-goong"], gsw: "Exgüsi.", ja: ["すみません。", "sumimasen"] },
  { topic: "talk", en: ["Do you speak English?", "du yu spiik ING-glisy"], id: ["Apakah Anda bisa bahasa Inggris?", "AH-pa-kah AN-da BEE-sa ba-HAH-sa ING-gris"], de: ["Sprechen Sie Englisch?", "SHPREH-khen zee ENG-lish"], gsw: "Redet Si Änglisch?", ja: ["英語を話せますか。", "eigo o hanasemasu ka"] },
  { topic: "talk", en: ["I don't understand.", "ai dount an-der-STEND"], id: ["Saya tidak mengerti.", "SAH-ya TEE-dak me-NGER-tee"], de: ["Ich verstehe nicht.", "ikh fer-SHTAY-uh nikht"], gsw: "Ich verstaa s nöd.", ja: ["分かりません。", "wakarimasen"] },
  { topic: "office", en: ["I would like to register.", "ai wud laik tu RE-jis-ter"], id: ["Saya ingin mendaftar.", "SAH-ya ING-in men-DAF-tar"], de: ["Ich möchte mich anmelden.", "ikh MERKH-tuh mikh UN-mel-den"], gsw: "Ich möcht mich aamälde.", ja: ["登録をしたいのですが。", "tooroku o shitai no desu ga"] },
  { topic: "office", en: ["Here is my passport.", "hiir is mai PAS-port"], id: ["Ini paspor saya.", "EE-nee PAS-por SAH-ya"], de: ["Hier ist mein Pass.", "heer ist mine PUSS"], gsw: "Da isch min Pass.", ja: ["これが私のパスポートです。", "kore ga watashi no pasupooto desu"] },
  { topic: "office", en: ["I have a reservation.", "ai hev e re-zer-VEI-syen"], id: ["Saya sudah pesan kamar.", "SAH-ya SOO-dah pe-SAN KAH-mar"], de: ["Ich habe reserviert.", "ikh HAH-buh ray-zer-VEERT"], gsw: "Ich ha reserviert.", ja: ["予約しています。", "yoyaku shite imasu"] },
];

export const LANGUAGES: Record<Language, { name: string; voice: string; read: string }> = {
  de: { name: "German", voice: "de-CH", read: "Capitals are stressed. \"kh\" is the soft sound at the back of the mouth." },
  id: { name: "Indonesian", voice: "id-ID", read: "Read it as written. \"c\" sounds like \"ch\"." },
  ja: { name: "Japanese", voice: "ja-JP", read: "Every syllable has the same length. Double vowels are held longer." },
  en: { name: "English", voice: "en-GB", read: "The line below is written for speakers of Indonesian." },
};
