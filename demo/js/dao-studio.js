/* ========================================
   DAO Studio: real DAOs on Akadal Chain
   Deploys and runs the AkadalDAO contract (demo/contracts/AkadalDAO.sol, compiled
   into js/dao-contract.js by demo/build_dao.js) through MetaMask.
   Reads go straight to the chain RPC; every write is signed in the wallet.
   Turkish by default, the language button switches to English.
   ======================================== */
(function () {
    'use strict';

    var OVR = window.DS_CONFIG || {};
    var CFG = {
        chainId: OVR.chainId || 1337,
        chainName: OVR.chainName || 'Akadal Chain',
        rpc: OVR.rpc || 'https://rpc.blockchain.akadal.tr',
        explorer: OVR.explorer || 'https://explorer.blockchain.akadal.tr',
        pollMs: OVR.pollMs || 4000,
        txTimeoutMs: OVR.txTimeoutMs || 180000
    };
    var ART = window.AKADAL_DAO_ARTIFACT;
    var TPL = window.DAO_TEMPLATES || [];
    var IFACE = (ART && window.ethers) ? new ethers.Interface(ART.abi) : null;
    var ZERO = '0x0000000000000000000000000000000000000000';
    var PROP_PAGE = 10;        // proposals per getProposals call
    var PROP_SHOW = 30;        // proposals loaded at first, and per "older" click
    var HOLDER_PAGE = 200;
    var AIRDROP_CHUNK = 100;   // addresses per mintBatch transaction
    var VOTE_GUARD = 30;       // seconds before the deadline when vote buttons switch off (15 s blocks + time in MetaMask)
    var PERIODS = [60, 120, 180, 300, 600, 900, 1800, 3600, 21600, 86400, 259200, 604800];
    var APPROVALS = [5000, 6666, 7500, 10000];
    var ACTIONS_BY_MODEL = {
        0: [0, 1, 2, 3, 7, 8, 9, 10, 11],
        1: [0, 1, 2, 3, 4, 5, 6, 11],
        2: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    };
    var ACTION_ICON = ['📝', '💸', '🪙', '🎁', '➕', '➖', '✍️', '👥', '⚖️', '⏱️', '🚪', '📜'];
    var TABS = ['create', 'find', 'overview', 'proposals', 'members', 'admin', 'events'];
    var DAO_TABS = ['overview', 'proposals', 'members', 'admin', 'events'];
    var EV_ICON = {
        DAOCreated: '🏛️', Transfer: '🪙', Approval: '✅', DelegateChanged: '🗳️', ProposalCreated: '📝',
        VoteCast: '🗳️', Signed: '✍️', Unsigned: '↩️', ProposalExecuted: '⚡', ProposalCanceled: '🛑',
        SignerAdded: '➕', SignerRemoved: '➖', ThresholdChanged: '✍️', RulesChanged: '⚖️',
        CharterChanged: '📜', AdminRenounced: '🔓', Deposit: '🏦', Joined: '🙋', JoinAmountChanged: '🚪'
    };

    // ------------------------------------------------------------------ texts
    var STR = {
        tr: {
            title: "DAO Stüdyosu",
            connect: "MetaMask'ı bağla",
            noWalletShort: "MetaMask yok",
            noWallet: "Tarayıcıda MetaMask bulunamadı. DAO'ları cüzdansız izleyebilirsiniz; işlem yapmak için MetaMask gerekir.",
            switchNet: "Akadal Chain'e geç",
            faucet: "Musluktan ETH al",
            faucetHint: "Adresinizi kopyalayıp musluk sayfasına yapıştırın.",
            netDown: "Zincire ulaşılamıyor, tekrar deneniyor",
            block: "Blok",
            you: "Sen", founder: "Kurucu", boardTag: "YK", treasuryTag: "Hazine",
            copy: "Kopyala", copied: "Kopyalandı", copyAddr: "Adresi kopyala", copyMine: "Adresimi kopyala",
            share: "Paylaşım bağlantısı", shareCopied: "Paylaşım bağlantısı kopyalandı. Öğrenciler bu bağlantıyla doğrudan bu DAO'ya gelir.",
            explorer: "Explorer", addToken: "Tokenı MetaMask'a ekle", tokenAdded: "Token MetaMask'a eklendi.",
            me: "Ben", remove: "Kaldır", empty: "(boş)", yes: "Evet", no: "Hayır", self: "kendisi",
            tab_create: "🏗️ Kur", tab_find: "🔎 DAO aç", tab_overview: "🏛️ Genel bakış", tab_proposals: "🗳️ Teklifler",
            tab_members: "🪙 Token ve üyeler", tab_admin: "🔑 Kurucu", tab_events: "📜 Olaylar",
            needDao: "Önce bir DAO kurun ya da açın.",
            loading: "Yükleniyor...",
            txSign: "Cüzdanda onay bekleniyor: {l}",
            txPending: "Zincire yazılıyor: {l}. Blok bekleniyor (yaklaşık 15 saniye).",
            txOk: "Tamamlandı: {l}",
            txErr: "Olmadı: {l}.",
            txBusy: "Önceki işlem bitmeden yenisi gönderilemez.",
            txTimeout: "İşlem 3 dakikada bloğa girmedi. Explorer'dan kontrol edin.",
            txReverted: "İşlem zincirde geri alındı: durum bu arada değişmiş olabilir (ör. oylama süresi doldu ya da teklif yürütüldü).",
            rejected: "İşlemi cüzdanda reddettiniz.",
            generic: "Beklenmeyen hata: {m}",
            fixErrors: "Formdaki hataları düzeltin.",
            // create
            step1: "Örnek seçin", step2: "Kimlik", step3: "Yönetim modeli", step4: "Oylama kuralları",
            step5: "Yönetim kurulu (çoklu imza)", step6: "Token dağıtımı", step7: "Özet ve kurulum",
            tplReal: "Gerçek hayatta", tplTry: "Derste deneyin",
            daoName: "DAO adı", tokenName: "Token adı", symbol: "Sembol",
            charter: "Anayasa", charterPh: "DAO'nun amacı ve temel kuralları",
            model0: "Topluluk oylaması", model1: "Yönetim kurulu (çoklu imza)", model2: "Genel kurul + yönetim kurulu",
            model0d: "Token sahipleri oylar, kabul edilen teklifi herkes yürütür. Uniswap ve Compound böyle yönetilir.",
            model1d: "Oylama yoktur. Kurul üyeleri teklif açar ve imzalar; N kişiden M imza toplanınca işlem yapılır. Safe cüzdanları böyle çalışır.",
            model2d: "Önce token sahipleri oylar, kabul edilen karar kurulun M imzasıyla yürütülür. Anonim şirkette genel kurul ve yönetim kurulu gibi.",
            wToken: "Token ağırlıklı", wTokenD: "Her token bir oydur; tokenı çok olanın oyu da çoktur.",
            wMember: "Üye başına bir oy", wMemberD: "Token miktarı fark etmez, her üyenin bir oyu vardır. Token devredilemez.",
            transferable: "Token devredilebilir (alınıp satılabilir)",
            transferableLocked: "Üye başına oyda token devredilemez: yoksa bir kişi tokenını yeni adreslere bölüp çok oy kazanırdı.",
            quorum: "Yeter sayı (%)", quorumHelp: "Oy hakkı olanların en az bu kadarı oy kullanmalı (evet + hayır + çekimser).",
            approval: "Karar eşiği", approvalHelp: "Evet oylarının evet + hayır toplamındaki payı. Çekimser oy yalnız katılıma sayılır.",
            appr5000: "Salt çoğunluk (evet hayırdan fazla)", appr6666: "Üçte iki", appr7500: "Dörtte üç", appr10000: "Oybirliği (hiç hayır yok)",
            period: "Oylama süresi",
            pthreshold: "Teklif eşiği (token)", pthresholdHelp: "Teklif açmak için gereken en az oy gücü. Kurucu ve kurul üyeleri her zaman açabilir.",
            boardRowPh: "kurul üyesinin adresi",
            boardAddMe: "Adresimi ekle", boardAddAccounts: "Cüzdandaki bağlı hesapları ekle", boardAddRow: "Satır ekle",
            boardThreshold: "Gereken imza (M)", boardMofN: "{n} üyeden {m} imza",
            boardHelp: "Kabul edilen teklif ancak M üye imzalayınca yürütülür. Eşik düşükse tek çalınan anahtar kasayı açar; yüksekse tek kaybolan anahtar kasayı kilitler.",
            noAccounts: "Önce cüzdanı bağlayın.",
            founderTokens: "Kurucuya (size) token", treasuryTokens: "Hazineye token (oy vermez)", ethDeposit: "Hazineye başlangıç ETH'si",
            joinOpen: "Açık katılım: herkes bir kez şu kadar token alabilir",
            joinHelp: "Derste adres toplamadan katılım içindir: öğrenci paylaşım bağlantısını açar ve \"Üye ol\" düğmesine basar. Bir kişi çok adresle çok kez katılabilir (Sybil saldırısı); gerçek DAO'lar üyeliği bu yüzden denetler.",
            membersList: "Üye listesi (her satıra bir adres, isterseniz yanına miktar)",
            membersPh: "0x1234...abcd 100\n0x5678...ef01",
            memberDefault: "Miktarı yazılmayan satırlara",
            deploy: "DAO'yu zincirde kur", deployLabel: "DAO kurulumu",
            deployed: "DAO kuruldu.", deployedAddr: "Adres: {a}. Bu adres hem DAO'nun hem tokenın adresidir.",
            distTitle: "Dağıtım",
            distFounder: "kurucuya {a} {s}", distMembers: "listedeki {n} adrese toplam {a} {s}", distTreasury: "hazineye {a} {s}",
            distEth: "hazineye {a} ETH", distJoin: "açık katılımla kişi başı {a} {s}", distNone: "kuruluşta kimseye token verilmez",
            errName: "DAO adı 1 ile 64 bayt arasında olmalı.",
            errTokenName: "Token adı 1 ile 64 bayt arasında olmalı.",
            errSymbol: "Sembol 1 ile 11 bayt arasında olmalı (Türkçe harf 2 bayt sayılır).",
            errCharter: "Anayasa en fazla 2000 bayt olabilir.",
            errQuorum: "Yeter sayı 0 ile 100 arasında olmalı.",
            errBoardEmpty: "Kurulda en az bir üye olmalı.",
            errBoardAddr: "Geçersiz kurul adresi: {a}",
            errBoardDup: "Aynı adres kurulda iki kez var: {a}",
            errBoardMax: "Kurulda en fazla 20 üye olabilir.",
            errM: "İmza eşiği 1 ile kurul üye sayısı arasında olmalı.",
            errAmount: "Geçersiz miktar: {a}. Sayıyı binlik ayırıcı olmadan yazın; ondalık için virgül ya da nokta kullanın (ör. 1000 ya da 2,5).",
            errMemberLine: "Okunamayan satır: {a}. Her satıra bir adres ve isterseniz binlik ayırıcı olmadan bir miktar yazın (ör. 1000).",
            errMembersMax: "Kuruluşta en fazla 200 adrese token verilebilir; kalanını sonra Kurucu sekmesinden dağıtın.",
            errNoVoters: "Oylamalı bir DAO'da oy verecek kimse yok: kurucuya ya da üyelere token verin veya açık katılımı açın.",
            errFounderWallet: "Kurucuya token vermek için önce cüzdanı bağlayın.",
            errJoin: "Açık katılım miktarı sıfırdan büyük olmalı.",
            errTitle: "Başlık 1 ile 200 bayt arasında olmalı.",
            errDesc: "Gerekçe en fazla 2000 bayt olabilir.",
            errCharterEmpty: "Yeni anayasa metnini gerekçe alanına yazın.",
            badAddr: "Geçersiz adres.",
            // rules
            rToken: "Her token bir oydur: tokenı çok olanın oyu da çoktur.",
            rMember: "Her üyenin bir oyu vardır: token miktarı oy gücünü değiştirmez.",
            rPass: "Bir teklifin geçmesi için katılım (evet + hayır + çekimser) en az {q} olmalı ve {a}.",
            a5000: "evet oyları hayır oylarından fazla olmalı",
            a6666: "evet oyları, evet ve hayır oylarının en az üçte ikisi olmalı",
            a7500: "evet oyları, evet ve hayır oylarının en az dörtte üçü olmalı",
            a10000: "hiç hayır oyu çıkmamalı",
            aOther: "evet oyları, evet ve hayır oylarının en az {p} kadarı olmalı",
            rPeriod: "Oylama {p} sürer.",
            rPropose0: "Teklif açmak için en az {n} {s} oy gücü gerekir; kurucu her zaman teklif açabilir.",
            rPropose2: "Teklif açmak için en az {n} {s} oy gücü gerekir; kurucu ve kurul üyeleri her zaman teklif açabilir.",
            rSnapshot: "Oy gücü, teklifin açıldığı bloktan bir önceki bloktaki bakiyeye göre sayılır.",
            rExec0: "Kabul edilen teklifi herkes yürütebilir.",
            rExec1: "Oylama yoktur. Kurul üyeleri teklif açar ve imzalar; {n} üyeden {m} imza toplanınca teklif yürütülür.",
            rExec2: "Genel kurulun kabul ettiği teklif, {n} kişilik yönetim kurulundan {m} imza toplanınca yürütülür.",
            rTransferable: "Token devredilebilir: alınıp satılabilir, oy gücü de onunla birlikte gider.",
            rNonTransferable: "Token devredilemez.",
            rJoin: "Açık katılım: herkes bir kez {a} {s} alabilir.",
            rFounderDraft: "Kurucu siz olursunuz: token basabilir, kurulu ve kuralları değiştirebilir, teklifleri veto edebilirsiniz. Yetkiyi bıraktığınızda DAO yalnız tekliflerle değişir.",
            rFounderLive: "Kurucu token basabilir, kurulu ve kuralları değiştirebilir, teklifleri veto edebilir.",
            rNoFounder: "Kurucu yetkisini bıraktı: DAO artık yalnız tekliflerle değişir.",
            // find
            findTitle: "Adresle aç", findPh: "0x... DAO adresi", open: "Aç",
            myDaos: "Bu tarayıcıda açtığınız DAO'lar", noMyDaos: "Henüz yok.",
            chainDaos: "Zincirdeki bütün DAO'lar", scan: "Zinciri tara", scanning: "Taranıyor...",
            noChainDaos: "Zincirde henüz DAO yok.", forget: "Listeden çıkar",
            notContract: "Bu adreste sözleşme yok.", notDao: "Bu adres bir AkadalDAO değil.",
            oldDao: "Bu DAO stüdyonun eski bir sürümüyle kurulmuş, açılamıyor.",
            // overview
            qsTitle: "Başlangıç", qsConnect: "MetaMask bağlı", qsChain: "Cüzdan Akadal Chain'de", qsEth: "İşlem ücreti için ETH var",
            qsMember: "DAO tokenına sahipsiniz", qsAskFounder: "Kurucudan token isteyin; adresinizi ona iletin.",
            qsVote: "Teklifler sekmesinde oy verin", qsSign: "Teklifler sekmesinde imzalayın",
            identity: "Kimlik", template: "Şablon", model: "Model", daoAddr: "DAO adresi", createdAt: "Kuruluş bloğu",
            charterNone: "Anayasa yazılmamış.",
            rules: "Kurallar", mQuorum: "Yeter sayı", mApproval: "Karar eşiği", mPeriod: "Oylama süresi", mPT: "Teklif eşiği",
            mSigners: "İmza eşiği", mJoin: "Açık katılım", mJoinOff: "kapalı",
            treasuryTitle: "Hazine", deposit: "Hazineye ETH gönder", depositBtn: "Gönder", depositLabel: "Hazineye ETH",
            tokenTitle: "Token", tokenAddr: "Token adresi", supply: "Toplam arz", holders: "Üye sayısı", decimals: "Ondalık",
            tokenSame: "DAO ile token aynı sözleşmededir: token adresi DAO adresidir. Tokenı bu adresle MetaMask'a ekleyip oradan da gönderebilirsiniz.",
            meTitle: "Benim durumum", myBalance: "Bakiyem", myVotes: "Oy gücüm", myDelegate: "Oyumu kullanan",
            canProposeQ: "Teklif açabilirim", amSigner: "Kurul üyesiyim", amAdmin: "Kurucuyum",
            connectFirst: "Durumunuzu görmek için cüzdanı bağlayın.",
            joinBtn: "Üye ol: {a} al", joined: "Açık katılımla üye oldunuz.", joinLabel: "Üye olma",
            boardTitle: "Yönetim kurulu", mOfN: "{n} üyeden {m} imza",
            // proposals
            newProp: "Yeni teklif", examples: "Hazır örnekler", action: "İşlem", pTitle: "Başlık", pDesc: "Gerekçe",
            pDescCharter: "Yeni anayasa metni", target: "Alıcı adres", targetSigner: "Kurul üyesi",
            amountEth: "Miktar (ETH)", amountTok: "Miktar ({s})", newM: "Yeni imza eşiği", newQuorum: "Yeni yeter sayı (%)",
            newApproval: "Yeni karar eşiği", newPeriod: "Yeni oylama süresi", newPT: "Yeni teklif eşiği ({s})",
            submit: "Teklifi aç", proposeLabel: "Teklif açma",
            snapshotNote: "Oy gücü, teklifin açıldığı bloktan bir önceki bloktaki bakiyeye göre sayılır. Teklif açıldıktan sonra alınan token o teklifte oy vermez.",
            cannotPropose: "Teklif açamazsınız: {r}",
            cpBoard: "bu DAO'da yalnız kurul üyeleri ve kurucu teklif açar.",
            cpTokens: "en az {n} {s} oy gücü gerekir.",
            cpConnect: "önce cüzdanı bağlayın.",
            a0: "Metin kararı", a1: "Hazineden ETH gönder", a2: "Yeni token bas", a3: "Hazineden token gönder",
            a4: "Kurula üye ekle", a5: "Kuruldan üye çıkar", a6: "İmza eşiğini değiştir", a7: "Yeter sayıyı değiştir",
            a8: "Karar eşiğini değiştir", a9: "Oylama süresini değiştir", a10: "Teklif eşiğini değiştir", a11: "Anayasayı değiştir",
            d0: "Bir karar kayda geçer; para ya da yetki hareket etmez.",
            d1: "Hazineden {amt} ETH gönderilir → {to}",
            d2: "{amt} {s} basılır → {to}",
            d3: "Hazineden {amt} {s} gönderilir → {to}",
            d4: "Kurula girer: {to}",
            d5: "Kuruldan çıkar: {to}",
            d6: "Yeni imza eşiği: {n} üyeden {m} imza",
            d7: "Yeni yeter sayı: {v}",
            d8: "Yeni karar eşiği: {v}",
            d9: "Yeni oylama süresi: {v}",
            d10: "Yeni teklif eşiği: {amt} {s}",
            d11: "Anayasa, aşağıdaki metinle değişir.",
            list: "Teklifler", none: "Henüz teklif yok.", noneFilter: "Bu filtrede teklif yok.",
            older: "Daha eski teklifleri göster", fAll: "Tümü", fOpen: "Açık", fDone: "Biten",
            st0: "Oylamada", st1: "Reddedildi", st2c: "Kabul edildi", st2early: "Kabul edildi (oylama sonucu kesin)",
            st2b: "İmza bekliyor ({s}/{m})", st2h: "Kabul edildi, imza bekliyor ({s}/{m})", st2ready: "Yürütülmeye hazır",
            st3: "Uygulandı", st4: "İptal edildi",
            for: "Evet", against: "Hayır", abstain: "Çekimser",
            participation: "Katılım", support: "Evet oranı", quorumMark: "yeter sayı",
            votableTok: "Oy hakkı olan toplam güç: {n}", votableMem: "Oy hakkı olan üye: {n}",
            left: "{t} kaldı", ended: "Süre doldu, sonuç sonraki blokta kesinleşir",
            yourVote: "Oyunuz: {v}", noWeight: "Bu teklifte oy hakkınız yok: teklif açılmadan önceki blokta oy gücünüz yoktu (token almamıştınız ya da oyunuzu devretmiştiniz).",
            failQuorum: "Reddedilme nedeni: katılım yetersiz ({p}, gereken {q}).",
            failSupport: "Reddedilme nedeni: evet oyları karar eşiğine ulaşmadı.",
            proposer: "Teklif eden", signatures: "İmzalar: {s}, gereken {m}", signaturesDone: "İmzalar: {s}",
            sign: "İmzala", unsign: "İmzayı geri çek", execute: "Yürüt", cancel: "İptal et", veto: "Veto et",
            voteLabel: "Oy #{id}: {v}", signLabel: "İmza #{id}", unsignLabel: "İmza geri alma #{id}",
            executeLabel: "Yürütme #{id}", cancelLabel: "İptal #{id}",
            confirmCancel: "#{id} numaralı teklif iptal edilsin mi? Bu geri alınamaz.",
            treasuryLow: "Hazinede yeterli ETH yok: yürütme başarısız olur.",
            treasuryTokLow: "Hazinede yeterli token yok: yürütme başarısız olur.",
            // members
            transferTitle: "Token gönder", to: "Alıcı", amount: "Miktar", send: "Gönder", sendLabel: "Token gönderimi",
            myBal: "Bakiyeniz: {a}",
            nonTransferable: "Bu DAO'nun tokenı devredilemez: üyelik kişiye bağlıdır.",
            delegateTitle: "Oyumu devret",
            delegateHelp: "Token sizde kalır, oy gücünüz seçtiğiniz adrese geçer. İstediğiniz an kendinize geri alabilirsiniz. Devir, açılmış tekliflerdeki oyları değiştirmez.",
            delegateBtn: "Devret", undelegate: "Kendime geri al", delegateLabel: "Oy devri",
            delegateNow: "Şu an oyunuzu kullanan: {a}",
            noDelegation: "Bu DAO'da oy devri yok: her üyenin bir oyu vardır.",
            delegateNeedTokens: "Oy devretmek için önce token sahibi olmalısınız.",
            holdersTitle: "Üyeler ve oy gücü", colAddr: "Adres", colBal: "Bakiye", colShare: "Pay", colVotes: "Oy gücü", colDelegate: "Oyunu kullanan",
            noHolders: "Henüz token sahibi yok.", treasuryRow: "oy vermez", firstN: "İlk {n} üye gösteriliyor.",
            delegatedIn: "devralınan oy",
            // admin
            adminOnly: "Bu sekme yalnız kurucu içindir.", adminIs: "Kurucu: {a}",
            adminIntro: "Kurucu yetkisi kuruluş içindir: token basar, kurulu ve kuralları ayarlar, teklifleri veto eder. Yetkiyi bırakınca DAO yalnız tekliflerle değişir.",
            mintTitle: "Token bas", mintBtn: "Bas", mintLabel: "Token basma",
            airdropTitle: "Toplu dağıtım (airdrop)",
            airdropHelp: "Her satıra bir adres yazın; yanına miktar yazmazsanız varsayılan miktar verilir. 100 adreslik paketler halinde gönderilir.",
            airdropDefault: "Varsayılan miktar", airdropBtn: "Dağıt", airdropLabel: "Toplu dağıtım {i}/{n}", airdropEmpty: "Listede adres yok.",
            joinTitle: "Açık katılım", joinNowOpen: "Şu an açık: herkes bir kez {a} {s} alabilir.", joinNowClosed: "Şu an kapalı.",
            joinSet: "Aç / güncelle", joinClose: "Kapat", joinSetLabel: "Açık katılım ayarı",
            boardAdmin: "Yönetim kurulu", addSigner: "Üye ekle", removeSigner: "Üyeyi çıkar", setM: "Eşiği kaydet",
            signerAddLabel: "Kurula üye ekleme", signerRemoveLabel: "Kuruldan üye çıkarma", thresholdLabel: "İmza eşiği",
            rulesTitle: "Oylama kuralları", saveRules: "Kuralları kaydet", rulesLabel: "Kural değişikliği",
            rulesNow: "Şu an: yeter sayı {q}, karar eşiği {a}, süre {p}, teklif eşiği {t}.",
            charterTitle: "Anayasa", saveCharter: "Anayasayı kaydet", charterLabel: "Anayasa değişikliği",
            renounceTitle: "Kurucu yetkisini bırak",
            renounceHelp: "Bundan sonra token basmak, kurulu ve kuralları değiştirmek yalnız teklif ve oylamayla olur. Kurucu veto hakkını da kaybeder. Bu işlem geri alınamaz.",
            renounceBtn: "Yetkiyi bırak", renounceConfirm: "Kurucu yetkisi kalıcı olarak bırakılsın mı? Bu işlem geri alınamaz.", renounceJoinOpen: "Önce açık katılımı kapatın: yetki bırakıldıktan sonra açık katılım hiçbir yoldan kapatılamaz.",
            renounceLabel: "Kurucu yetkisini bırakma",
            // events
            evTitle: "Zincirdeki olaylar", evNone: "Henüz olay yok.",
            evDAOCreated: "DAO kuruldu: {n}",
            evMint: "{a} {s} basıldı → {to}", evTransfer: "{from} → {to}: {a} {s}",
            evApproval: "{o}, {sp} için harcama izni verdi",
            evDelegate: "{a} oyunu devretti → {to}",
            evProposal: "Teklif #{id} açıldı: {t}",
            evVote: "{a}, #{id} için {v} oyu verdi ({w})",
            evSigned: "{a}, #{id} teklifini imzaladı", evUnsigned: "{a}, #{id} imzasını geri çekti",
            evExecuted: "Teklif #{id} uygulandı", evCanceled: "Teklif #{id} iptal edildi ({a})",
            evSignerAdded: "Kurula katıldı: {a}", evSignerRemoved: "Kuruldan çıktı: {a}",
            evThreshold: "İmza eşiği: {m}",
            evRules: "Kurallar: yeter sayı {q}, karar eşiği {a}, süre {p}, teklif eşiği {t}",
            evCharter: "Anayasa değişti", evRenounced: "Kurucu yetkisini bıraktı: {a}",
            evDeposit: "Hazineye {a} ETH geldi ({from})", evJoined: "{a} üye oldu ({n} {s})",
            evJoinAmount: "Açık katılım miktarı: {n}",
            // contract errors
            e_NotAdmin: "Bunu yalnız kurucu yapabilir.",
            e_NotSigner: "Bu adres yönetim kurulunda değil.",
            e_CannotPropose: "Teklif açma hakkınız yok: oy gücünüz teklif eşiğinin altında ya da kurul üyesi değilsiniz.",
            e_BadModel: "Geçersiz yönetim modeli.",
            e_BadThreshold: "İmza eşiği 1 ile kurul üye sayısı arasında olmalı.",
            e_BadQuorum: "Yeter sayı %0 ile %100 arasında olmalı.",
            e_BadApproval: "Karar eşiği %50 ile %100 arasında olmalı.",
            e_BadPeriod: "Oylama süresi 1 dakika ile 30 gün arasında olmalı.",
            e_BadText: "Metin boş ya da çok uzun.",
            e_BadAction: "Geçersiz işlem türü.",
            e_BadValue: "Geçersiz değer: miktar sıfır olamaz, teklif eşiği toplam arzı aşamaz.",
            e_BadSupport: "Geçersiz oy.",
            e_InvalidAddress: "Geçersiz adres.",
            e_AlreadySigner: "Bu adres zaten kurulda.",
            e_TooManySigners: "Kurulda en fazla 20 üye olabilir.",
            e_LastSigner: "Kurulun son üyesi çıkarılamaz.",
            e_BoardDisabled: "Topluluk modelinde yönetim kurulu yoktur.",
            e_LengthMismatch: "Adres ve miktar sayıları eşleşmiyor.",
            e_TooMany: "Tek işlemde en fazla 200 adres olabilir.",
            e_UnknownProposal: "Böyle bir teklif yok.",
            e_VotingClosed: "Bu teklifte oylama kapandı.",
            e_VotingDisabled: "Bu DAO'da oylama yok; kurul imzalar.",
            e_AlreadyVoted: "Bu teklifte zaten oy verdiniz.",
            e_NoVotingPower: "Bu teklifte oy gücünüz yok: teklif açılmadan önceki blokta tokenınız yoktu.",
            e_NotSucceeded: "Teklif kabul edilmedi ya da oylama sürüyor.",
            e_NotEnoughSignatures: "Yeterli kurul imzası yok.",
            e_AlreadySigned: "Bu teklifi zaten imzaladınız.",
            e_NotSignedYet: "Bu teklifi imzalamamıştınız.",
            e_ProposalDefeated: "Reddedilen teklif imzalanamaz.",
            e_AlreadyFinalized: "Teklif zaten uygulandı ya da iptal edildi.",
            e_NotAllowed: "Teklifi yalnız teklif eden ya da kurucu iptal edebilir.",
            e_InsufficientBalance: "Token bakiyeniz yetersiz.",
            e_InsufficientAllowance: "Harcama izni yetersiz.",
            e_NonTransferable: "Bu DAO'nun tokenı devredilemez.",
            e_DelegationDisabled: "Bu DAO'da oy devri yok.",
            e_TreasuryEthLow: "Hazinede yeterli ETH yok.",
            e_TreasuryTokensLow: "Hazinede yeterli token yok.",
            e_EthTransferFailed: "Alıcı ETH'yi kabul etmedi.",
            e_SupplyOverflow: "Toplam arz sınırı aşıldı.",
            e_TransferableMembers: "Üye başına oyda token devredilemez olmalı.",
            e_JoinClosed: "Açık katılım kapalı.",
            e_AlreadyJoined: "Bu adres açık katılımla zaten üye oldu.",
            e_funds: "ETH bakiyeniz işlem ücretine yetmiyor. Musluktan ETH alın."
        },
        en: {
            title: "DAO Studio",
            connect: "Connect MetaMask",
            noWalletShort: "No MetaMask",
            noWallet: "MetaMask was not found in this browser. You can watch DAOs without a wallet; you need MetaMask to act.",
            switchNet: "Switch to Akadal Chain",
            faucet: "Get ETH from the faucet",
            faucetHint: "Copy your address and paste it into the faucet page.",
            netDown: "Cannot reach the chain, retrying",
            block: "Block",
            you: "You", founder: "Founder", boardTag: "Board", treasuryTag: "Treasury",
            copy: "Copy", copied: "Copied", copyAddr: "Copy address", copyMine: "Copy my address",
            share: "Share link", shareCopied: "Share link copied. Students land directly on this DAO with it.",
            explorer: "Explorer", addToken: "Add token to MetaMask", tokenAdded: "Token added to MetaMask.",
            me: "Me", remove: "Remove", empty: "(empty)", yes: "Yes", no: "No", self: "itself",
            tab_create: "🏗️ Create", tab_find: "🔎 Open DAO", tab_overview: "🏛️ Overview", tab_proposals: "🗳️ Proposals",
            tab_members: "🪙 Token & members", tab_admin: "🔑 Founder", tab_events: "📜 Events",
            needDao: "Create or open a DAO first.",
            loading: "Loading...",
            txSign: "Waiting for wallet approval: {l}",
            txPending: "Writing to the chain: {l}. Waiting for a block (about 15 seconds).",
            txOk: "Done: {l}",
            txErr: "Failed: {l}.",
            txBusy: "Wait for the previous transaction to finish.",
            txTimeout: "The transaction was not mined within 3 minutes. Check it in the explorer.",
            txReverted: "The transaction was reverted on chain: the state may have changed meanwhile (e.g. voting ended or the proposal was executed).",
            rejected: "You rejected the transaction in the wallet.",
            generic: "Unexpected error: {m}",
            fixErrors: "Fix the errors in the form.",
            step1: "Pick an example", step2: "Identity", step3: "Governance model", step4: "Voting rules",
            step5: "Board of directors (multisig)", step6: "Token distribution", step7: "Summary and deployment",
            tplReal: "In real life", tplTry: "Try it in class",
            daoName: "DAO name", tokenName: "Token name", symbol: "Symbol",
            charter: "Charter", charterPh: "The DAO's purpose and basic rules",
            model0: "Community vote", model1: "Board multisig", model2: "Assembly vote + board",
            model0d: "Token holders vote and anyone executes a passed proposal. Uniswap and Compound work this way.",
            model1d: "No voting. Board members propose and sign; the action runs once M of N have signed. Safe wallets work this way.",
            model2d: "Token holders vote first, then M board signatures carry out the decision. Like a shareholders' meeting and a board of directors.",
            wToken: "Token-weighted", wTokenD: "Every token is one vote; more tokens mean more votes.",
            wMember: "One member, one vote", wMemberD: "Token amounts do not matter, every member has one vote. Tokens cannot be transferred.",
            transferable: "Token is transferable (can be bought and sold)",
            transferableLocked: "With one vote per member the token cannot be transferable: otherwise one person could split tokens over new addresses and gain many votes.",
            quorum: "Quorum (%)", quorumHelp: "At least this share of the voting power must vote (for + against + abstain).",
            approval: "Approval threshold", approvalHelp: "Share of for votes in for + against. Abstain counts only for turnout.",
            appr5000: "Simple majority (more for than against)", appr6666: "Two thirds", appr7500: "Three quarters", appr10000: "Unanimous (no against votes)",
            period: "Voting period",
            pthreshold: "Proposal threshold (tokens)", pthresholdHelp: "Minimum voting power needed to propose. The founder and board members can always propose.",
            boardRowPh: "board member address",
            boardAddMe: "Add my address", boardAddAccounts: "Add connected wallet accounts", boardAddRow: "Add row",
            boardThreshold: "Signatures needed (M)", boardMofN: "{m} of {n} signatures",
            boardHelp: "A passed proposal runs only after M members sign. A low threshold lets one stolen key open the treasury; a high one lets one lost key lock it.",
            noAccounts: "Connect the wallet first.",
            founderTokens: "Tokens for the founder (you)", treasuryTokens: "Tokens for the treasury (do not vote)", ethDeposit: "Starting ETH for the treasury",
            joinOpen: "Open membership: anyone can claim this many tokens once",
            joinHelp: "For joining in class without collecting addresses: a student opens the share link and presses \"Join\". One person with many addresses can join many times (a Sybil attack); real DAOs gate membership for this reason.",
            membersList: "Member list (one address per line, optionally followed by an amount)",
            membersPh: "0x1234...abcd 100\n0x5678...ef01",
            memberDefault: "For lines without an amount",
            deploy: "Deploy the DAO on chain", deployLabel: "DAO deployment",
            deployed: "DAO deployed.", deployedAddr: "Address: {a}. It is the address of both the DAO and its token.",
            distTitle: "Distribution",
            distFounder: "{a} {s} to the founder", distMembers: "{a} {s} in total to {n} listed addresses", distTreasury: "{a} {s} to the treasury",
            distEth: "{a} ETH to the treasury", distJoin: "{a} {s} per person through open membership", distNone: "nobody receives tokens at deployment",
            errName: "The DAO name must be 1 to 64 bytes.",
            errTokenName: "The token name must be 1 to 64 bytes.",
            errSymbol: "The symbol must be 1 to 11 bytes (Turkish letters count as 2 bytes).",
            errCharter: "The charter can be at most 2000 bytes.",
            errQuorum: "The quorum must be between 0 and 100.",
            errBoardEmpty: "The board needs at least one member.",
            errBoardAddr: "Invalid board address: {a}",
            errBoardDup: "The same address is on the board twice: {a}",
            errBoardMax: "The board can have at most 20 members.",
            errM: "The signature threshold must be between 1 and the board size.",
            errAmount: "Invalid amount: {a}. Type the number without thousands separators; use a comma or a dot for decimals (e.g. 1000 or 2.5).",
            errMemberLine: "Unreadable line: {a}. Put one address per line and, if you like, an amount without thousands separators (e.g. 1000).",
            errMembersMax: "At most 200 addresses can receive tokens at deployment; airdrop the rest from the Founder tab later.",
            errNoVoters: "A voting DAO needs voters: give tokens to the founder or members, or open membership.",
            errFounderWallet: "Connect the wallet to give tokens to the founder.",
            errJoin: "The open membership amount must be above zero.",
            errTitle: "The title must be 1 to 200 bytes.",
            errDesc: "The reason can be at most 2000 bytes.",
            errCharterEmpty: "Write the new charter in the reason field.",
            badAddr: "Invalid address.",
            rToken: "Every token is one vote: more tokens mean more votes.",
            rMember: "Every member has one vote: the token amount does not change voting power.",
            rPass: "A proposal passes when turnout (for + against + abstain) reaches {q} and {a}.",
            a5000: "there are more for votes than against votes",
            a6666: "for votes are at least two thirds of for + against",
            a7500: "for votes are at least three quarters of for + against",
            a10000: "nobody votes against",
            aOther: "for votes are at least {p} of for + against",
            rPeriod: "Voting lasts {p}.",
            rPropose0: "Proposing needs at least {n} {s} of voting power; the founder can always propose.",
            rPropose2: "Proposing needs at least {n} {s} of voting power; the founder and board members can always propose.",
            rSnapshot: "Voting power is read from the block before the proposal was created.",
            rExec0: "Anyone can execute a passed proposal.",
            rExec1: "There is no vote. Board members propose and sign; a proposal runs once {m} of the {n} members sign.",
            rExec2: "A proposal the assembly passes runs once {m} of the {n} board members sign.",
            rTransferable: "The token is transferable: it can be bought and sold, and its voting power moves with it.",
            rNonTransferable: "The token cannot be transferred.",
            rJoin: "Open membership: anyone can claim {a} {s} once.",
            rFounderDraft: "You become the founder: you can mint tokens, change the board and the rules, and veto proposals. Once you give this up, only proposals can change the DAO.",
            rFounderLive: "The founder can mint tokens, change the board and the rules, and veto proposals.",
            rNoFounder: "The founder gave up the role: only proposals can change the DAO now.",
            findTitle: "Open by address", findPh: "0x... DAO address", open: "Open",
            myDaos: "DAOs you opened in this browser", noMyDaos: "None yet.",
            chainDaos: "All DAOs on the chain", scan: "Scan the chain", scanning: "Scanning...",
            noChainDaos: "There is no DAO on the chain yet.", forget: "Remove from list",
            notContract: "There is no contract at this address.", notDao: "This address is not an AkadalDAO.",
            oldDao: "This DAO was created by an older studio version and cannot be opened.",
            qsTitle: "Getting started", qsConnect: "MetaMask connected", qsChain: "Wallet on Akadal Chain", qsEth: "ETH for transaction fees",
            qsMember: "You hold the DAO token", qsAskFounder: "Ask the founder for tokens; send them your address.",
            qsVote: "Vote in the Proposals tab", qsSign: "Sign in the Proposals tab",
            identity: "Identity", template: "Template", model: "Model", daoAddr: "DAO address", createdAt: "Created in block",
            charterNone: "No charter written.",
            rules: "Rules", mQuorum: "Quorum", mApproval: "Approval", mPeriod: "Voting period", mPT: "Proposal threshold",
            mSigners: "Signature threshold", mJoin: "Open membership", mJoinOff: "closed",
            treasuryTitle: "Treasury", deposit: "Send ETH to the treasury", depositBtn: "Send", depositLabel: "ETH to treasury",
            tokenTitle: "Token", tokenAddr: "Token address", supply: "Total supply", holders: "Members", decimals: "Decimals",
            tokenSame: "The DAO and its token are one contract: the token address is the DAO address. Add the token to MetaMask with it and send from there too.",
            meTitle: "My status", myBalance: "My balance", myVotes: "My voting power", myDelegate: "Who votes for me",
            canProposeQ: "I can propose", amSigner: "I am on the board", amAdmin: "I am the founder",
            connectFirst: "Connect the wallet to see your status.",
            joinBtn: "Join: get {a}", joined: "You joined through open membership.", joinLabel: "Joining",
            boardTitle: "Board of directors", mOfN: "{m} of {n} signatures",
            newProp: "New proposal", examples: "Ready examples", action: "Action", pTitle: "Title", pDesc: "Reason",
            pDescCharter: "New charter text", target: "Recipient address", targetSigner: "Board member",
            amountEth: "Amount (ETH)", amountTok: "Amount ({s})", newM: "New signature threshold", newQuorum: "New quorum (%)",
            newApproval: "New approval threshold", newPeriod: "New voting period", newPT: "New proposal threshold ({s})",
            submit: "Open proposal", proposeLabel: "New proposal",
            snapshotNote: "Voting power is read from the block before the proposal was created. Tokens received after that do not vote on it.",
            cannotPropose: "You cannot propose: {r}",
            cpBoard: "in this DAO only board members and the founder propose.",
            cpTokens: "you need at least {n} {s} of voting power.",
            cpConnect: "connect the wallet first.",
            a0: "Text decision", a1: "Send ETH from treasury", a2: "Mint new tokens", a3: "Send tokens from treasury",
            a4: "Add board member", a5: "Remove board member", a6: "Change signature threshold", a7: "Change quorum",
            a8: "Change approval threshold", a9: "Change voting period", a10: "Change proposal threshold", a11: "Replace the charter",
            d0: "A decision goes on record; no money or power moves.",
            d1: "{amt} ETH from the treasury → {to}",
            d2: "{amt} {s} minted → {to}",
            d3: "{amt} {s} from the treasury → {to}",
            d4: "Joins the board: {to}",
            d5: "Leaves the board: {to}",
            d6: "New signature threshold: {m} of {n}",
            d7: "New quorum: {v}",
            d8: "New approval threshold: {v}",
            d9: "New voting period: {v}",
            d10: "New proposal threshold: {amt} {s}",
            d11: "The charter is replaced with the text below.",
            list: "Proposals", none: "No proposals yet.", noneFilter: "No proposals in this filter.",
            older: "Show older proposals", fAll: "All", fOpen: "Open", fDone: "Closed",
            st0: "Voting", st1: "Defeated", st2c: "Passed", st2early: "Passed (vote outcome final)",
            st2b: "Waiting for signatures ({s}/{m})", st2h: "Passed, waiting for signatures ({s}/{m})", st2ready: "Ready to execute",
            st3: "Executed", st4: "Canceled",
            for: "For", against: "Against", abstain: "Abstain",
            participation: "Turnout", support: "For share", quorumMark: "quorum",
            votableTok: "Voting power that can vote: {n}", votableMem: "Members who can vote: {n}",
            left: "{t} left", ended: "Time is up, the result is final in the next block",
            yourVote: "Your vote: {v}", noWeight: "You cannot vote on this proposal: you had no voting power in the block before it opened (no tokens yet, or your vote was delegated).",
            failQuorum: "Defeated: turnout too low ({p}, needed {q}).",
            failSupport: "Defeated: for votes did not reach the approval threshold.",
            proposer: "Proposer", signatures: "Signatures: {s}, needed {m}", signaturesDone: "Signatures: {s}",
            sign: "Sign", unsign: "Withdraw signature", execute: "Execute", cancel: "Cancel", veto: "Veto",
            voteLabel: "Vote #{id}: {v}", signLabel: "Signature #{id}", unsignLabel: "Withdraw signature #{id}",
            executeLabel: "Execute #{id}", cancelLabel: "Cancel #{id}",
            confirmCancel: "Cancel proposal #{id}? This cannot be undone.",
            treasuryLow: "The treasury does not have enough ETH: execution will fail.",
            treasuryTokLow: "The treasury does not have enough tokens: execution will fail.",
            transferTitle: "Send tokens", to: "Recipient", amount: "Amount", send: "Send", sendLabel: "Token transfer",
            myBal: "Your balance: {a}",
            nonTransferable: "This DAO's token cannot be transferred: membership is personal.",
            delegateTitle: "Delegate my vote",
            delegateHelp: "The tokens stay with you; your voting power moves to the address you choose. You can take it back at any time. Delegating does not change votes on proposals that are already open.",
            delegateBtn: "Delegate", undelegate: "Take it back", delegateLabel: "Delegation",
            delegateNow: "Who votes for you now: {a}",
            noDelegation: "There is no delegation in this DAO: every member has one vote.",
            delegateNeedTokens: "You need tokens before you can delegate.",
            holdersTitle: "Members and voting power", colAddr: "Address", colBal: "Balance", colShare: "Share", colVotes: "Voting power", colDelegate: "Votes through",
            noHolders: "Nobody holds tokens yet.", treasuryRow: "does not vote", firstN: "Showing the first {n} members.",
            delegatedIn: "delegated votes",
            adminOnly: "This tab is for the founder only.", adminIs: "Founder: {a}",
            adminIntro: "The founder role is for setting up: mint tokens, set the board and the rules, veto proposals. After giving it up only proposals change the DAO.",
            mintTitle: "Mint tokens", mintBtn: "Mint", mintLabel: "Minting",
            airdropTitle: "Airdrop",
            airdropHelp: "One address per line; lines without an amount get the default. Sent in packages of 100 addresses.",
            airdropDefault: "Default amount", airdropBtn: "Airdrop", airdropLabel: "Airdrop {i}/{n}", airdropEmpty: "No addresses in the list.",
            joinTitle: "Open membership", joinNowOpen: "Open now: anyone can claim {a} {s} once.", joinNowClosed: "Closed now.",
            joinSet: "Open / update", joinClose: "Close", joinSetLabel: "Open membership setting",
            boardAdmin: "Board of directors", addSigner: "Add member", removeSigner: "Remove member", setM: "Save threshold",
            signerAddLabel: "Add board member", signerRemoveLabel: "Remove board member", thresholdLabel: "Signature threshold",
            rulesTitle: "Voting rules", saveRules: "Save rules", rulesLabel: "Rule change",
            rulesNow: "Now: quorum {q}, approval {a}, period {p}, proposal threshold {t}.",
            charterTitle: "Charter", saveCharter: "Save charter", charterLabel: "Charter change",
            renounceTitle: "Give up the founder role",
            renounceHelp: "From then on minting tokens and changing the board or the rules happen only through proposals and votes. The founder also loses the veto. This cannot be undone.",
            renounceBtn: "Give it up", renounceConfirm: "Give up the founder role for good? This cannot be undone.", renounceJoinOpen: "Close open membership first: once the founder role is given up, open membership can never be closed.",
            renounceLabel: "Giving up the founder role",
            evTitle: "Events on the chain", evNone: "No events yet.",
            evDAOCreated: "DAO created: {n}",
            evMint: "{a} {s} minted → {to}", evTransfer: "{from} → {to}: {a} {s}",
            evApproval: "{o} approved {sp} to spend",
            evDelegate: "{a} delegated → {to}",
            evProposal: "Proposal #{id} opened: {t}",
            evVote: "{a} voted {v} on #{id} ({w})",
            evSigned: "{a} signed #{id}", evUnsigned: "{a} withdrew the signature on #{id}",
            evExecuted: "Proposal #{id} executed", evCanceled: "Proposal #{id} canceled ({a})",
            evSignerAdded: "Joined the board: {a}", evSignerRemoved: "Left the board: {a}",
            evThreshold: "Signature threshold: {m}",
            evRules: "Rules: quorum {q}, approval {a}, period {p}, proposal threshold {t}",
            evCharter: "Charter changed", evRenounced: "The founder gave up the role: {a}",
            evDeposit: "{a} ETH came into the treasury ({from})", evJoined: "{a} joined ({n} {s})",
            evJoinAmount: "Open membership amount: {n}",
            e_NotAdmin: "Only the founder can do this.",
            e_NotSigner: "This address is not on the board.",
            e_CannotPropose: "You cannot propose: your voting power is below the proposal threshold or you are not on the board.",
            e_BadModel: "Invalid governance model.",
            e_BadThreshold: "The signature threshold must be between 1 and the board size.",
            e_BadQuorum: "The quorum must be between 0% and 100%.",
            e_BadApproval: "The approval threshold must be between 50% and 100%.",
            e_BadPeriod: "The voting period must be between 1 minute and 30 days.",
            e_BadText: "The text is empty or too long.",
            e_BadAction: "Invalid action.",
            e_BadValue: "Invalid value: amounts cannot be zero and the proposal threshold cannot exceed the supply.",
            e_BadSupport: "Invalid vote.",
            e_InvalidAddress: "Invalid address.",
            e_AlreadySigner: "This address is already on the board.",
            e_TooManySigners: "The board can have at most 20 members.",
            e_LastSigner: "The last board member cannot be removed.",
            e_BoardDisabled: "The community model has no board.",
            e_LengthMismatch: "The numbers of addresses and amounts differ.",
            e_TooMany: "At most 200 addresses per transaction.",
            e_UnknownProposal: "There is no such proposal.",
            e_VotingClosed: "Voting on this proposal is closed.",
            e_VotingDisabled: "This DAO has no voting; the board signs.",
            e_AlreadyVoted: "You already voted on this proposal.",
            e_NoVotingPower: "You cannot vote on this proposal: you held no tokens in the block before it opened.",
            e_NotSucceeded: "The proposal has not passed or voting is still running.",
            e_NotEnoughSignatures: "Not enough board signatures.",
            e_AlreadySigned: "You already signed this proposal.",
            e_NotSignedYet: "You had not signed this proposal.",
            e_ProposalDefeated: "A defeated proposal cannot be signed.",
            e_AlreadyFinalized: "The proposal was already executed or canceled.",
            e_NotAllowed: "Only the proposer or the founder can cancel a proposal.",
            e_InsufficientBalance: "Your token balance is too low.",
            e_InsufficientAllowance: "The allowance is too low.",
            e_NonTransferable: "This DAO's token cannot be transferred.",
            e_DelegationDisabled: "This DAO has no delegation.",
            e_TreasuryEthLow: "The treasury does not have enough ETH.",
            e_TreasuryTokensLow: "The treasury does not have enough tokens.",
            e_EthTransferFailed: "The recipient did not accept the ETH.",
            e_SupplyOverflow: "The total supply limit was exceeded.",
            e_TransferableMembers: "With one vote per member the token must be non-transferable.",
            e_JoinClosed: "Open membership is closed.",
            e_AlreadyJoined: "This address already joined through open membership.",
            e_funds: "Your ETH balance does not cover the fee. Get ETH from the faucet."
        }
    };
    var KIND = {
        tr: { social: 'Sosyal', corporate: 'Kurumsal', treasury: 'Ortak kasa', protocol: 'Protokol', grant: 'Hibe', investment: 'Yatırım', service: 'Hizmet', custom: 'Özel' },
        en: { social: 'Social', corporate: 'Corporate', treasury: 'Shared treasury', protocol: 'Protocol', grant: 'Grant', investment: 'Investment', service: 'Service', custom: 'Custom' }
    };

    // ------------------------------------------------------------------ state
    var S = {
        lang: 'tr', tab: 'create', started: false, root: null,
        rp: null, eth: null, bp: null, signer: null, account: null, chainId: null, ethBal: null, bound: false,
        block: 0, skew: 0, netOk: true,
        daoAddr: null, dao: null, info: null, me: null, props: [], propFrom: 0, propFromLoaded: 0,
        holders: [], extraVoters: [],
        events: [], evFrom: 0, evKey: null, sigs: {},
        busy: false, tx: null, refreshing: false, again: false,
        tplKey: 'sinif', chainDaos: null, scanning: false, filter: 'all', builtFor: null
    };

    // ------------------------------------------------------------------ small helpers
    function $(id) { return document.getElementById(id); }
    function t(key, vars) {
        var d = STR[S.lang] || STR.tr;
        var s = d[key] != null ? d[key] : STR.tr[key];
        if (s == null) return key;
        if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
        return s;
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function bytesLen(s) { return new TextEncoder().encode(s || '').length; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function same(a, b) { return !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase(); }
    function short(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : ''; }
    function unesc(s) {
        return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    }
    function toast(msg) { if (typeof window.showToast === 'function') window.showToast(unesc(msg), 4000); }
    function locale() { return S.lang === 'tr' ? 'tr-TR' : 'en-US'; }
    function decSep() { return S.lang === 'tr' ? ',' : '.'; }
    function fmtInt(n) {
        try { return BigInt(n).toLocaleString(locale()); } catch (e) { return String(n); }
    }
    function fmtUnits(wei, maxDec) {
        if (wei == null) return '-';
        var x = BigInt(wei), neg = x < 0n;
        if (neg) x = -x;
        var parts = ethers.formatUnits(x, 18).split('.');
        var fracAll = (parts[1] || '').replace(/0+$/, '');
        var frac = fracAll.slice(0, maxDec == null ? 4 : maxDec).replace(/0+$/, '');
        if (!frac && parts[0] === '0' && fracAll) frac = fracAll; // tiny amounts: show every digit
        return (neg ? '-' : '') + fmtInt(parts[0]) + (frac ? decSep() + frac : '');
    }
    function pctFmt(bps) {
        var v = Math.round(Number(bps)) / 100;
        var s = String(Math.round(v * 100) / 100).replace('.', decSep());
        return S.lang === 'tr' ? '%' + s : s + '%';
    }
    function ratioBps(num, den) {
        if (!den || den === 0n) return 0;
        return Number(BigInt(num) * 10000n / BigInt(den));
    }
    function fmtDur(sec) {
        sec = Math.max(0, Math.round(Number(sec)));
        var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
        var tr = S.lang === 'tr', out = [];
        function u(n, trw, en1, enN) { out.push(n + ' ' + (tr ? trw : (n === 1 ? en1 : enN))); }
        if (d) u(d, 'gün', 'day', 'days');
        if (h) u(h, 'saat', 'hour', 'hours');
        if (m) u(m, 'dakika', 'minute', 'minutes');
        if (s || !out.length) u(s, 'saniye', 'second', 'seconds');
        return out.join(' ');
    }
    function fmtClock(sec) {
        sec = Math.max(0, Math.floor(sec));
        var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
        function p(n) { return (n < 10 ? '0' : '') + n; }
        var c = (d || h ? p(h) + ':' : '') + p(m) + ':' + p(s);
        return d ? d + (S.lang === 'tr' ? ' gün ' : 'd ') + c : c;
    }
    function chainNow() { return Math.floor(Date.now() / 1000 + S.skew); }
    function parseAmt(str, allowZero) {
        var s = String(str == null ? '' : str).trim();
        // The Turkish UI prints 1000 as "1.000"; read as a decimal that would be 1 token.
        if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) return null;
        s = s.replace(',', '.');
        if (s === '') return allowZero ? 0n : null;
        if (/^\.\d+$/.test(s)) s = '0' + s;
        if (!/^\d+(\.\d{1,18})?$/.test(s)) return null;
        var v = ethers.parseUnits(s, 18);
        if (v === 0n && !allowZero) return null;
        return v;
    }
    function normAddr(a) {
        a = String(a || '').trim();
        if (!ethers.isAddress(a)) return null;
        return ethers.getAddress(a.toLowerCase());
    }
    function setHtml(el, html) {
        if (!el) return;
        if (el._dsLast === html) return;
        el._dsLast = html;
        el.innerHTML = html;
    }
    function val(id, v) { var el = $(id); if (el) el.value = v == null ? '' : v; }
    function radioVal(name) {
        var el = S.root.querySelector('input[name="' + name + '"]:checked');
        return el ? el.value : null;
    }
    function setRadio(name, v) {
        S.root.querySelectorAll('input[name="' + name + '"]').forEach(function (r) { r.checked = r.value === String(v); });
    }
    function field(id, label, control, cls, help) {
        return '<div class="form-group ' + (cls || '') + '">' +
            (label ? '<label class="form-label" for="' + id + '">' + label + '</label>' : '') +
            control + (help ? '<div class="ds-help">' + help + '</div>' : '') + '</div>';
    }
    function li(s) { return '<li>' + s + '</li>'; }
    function metric(label, value, color) {
        return '<div class="te-metric"><div class="te-metric-label">' + label + '</div><div class="te-metric-value"' +
            (color ? ' style="color:var(--accent-' + color + ')"' : '') + '>' + value + '</div></div>';
    }
    function findTpl(key) { for (var i = 0; i < TPL.length; i++) if (TPL[i].key === key) return TPL[i]; return null; }
    function tplIcon(key) { var tp = findTpl(key); return tp ? tp.icon : '🏛️'; }
    function modelName(m) { return t('model' + (m === 0 || m === 1 || m === 2 ? m : 0)); }
    function kindName(k) { return (KIND[S.lang] || KIND.tr)[k] || k; }
    function actionName(a) { return t('a' + a); }
    function approvalLabel(bps) {
        bps = Number(bps);
        return APPROVALS.indexOf(bps) >= 0 ? t('appr' + bps) : pctFmt(bps);
    }
    function approvalShort(bps) {
        bps = Number(bps);
        if (bps === 5000) return S.lang === 'tr' ? '%50+' : '50%+';
        return pctFmt(bps);
    }
    function approvalSentence(bps) {
        bps = Number(bps);
        return APPROVALS.indexOf(bps) >= 0 ? t('a' + bps) : t('aOther', { p: pctFmt(bps) });
    }
    function approvalOptions(extra) {
        var list = APPROVALS.slice();
        if (extra != null && list.indexOf(Number(extra)) < 0) list.push(Number(extra));
        return list.map(function (b) { return '<option value="' + b + '">' + approvalLabel(b) + '</option>'; }).join('');
    }
    function periodOptions(extra) {
        var list = PERIODS.slice();
        if (extra != null && list.indexOf(Number(extra)) < 0) { list.push(Number(extra)); list.sort(function (a, b) { return a - b; }); }
        return list.map(function (p) { return '<option value="' + p + '">' + fmtDur(p) + '</option>'; }).join('');
    }
    function ensureOption(sel, value, label) {
        if (!sel) return;
        value = String(value);
        for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === value) return;
        var o = document.createElement('option');
        o.value = value; o.textContent = label;
        sel.appendChild(o);
    }
    function syncSelect(sel, pairs) {
        if (!sel || document.activeElement === sel) return;
        var html = pairs.map(function (p) { return '<option value="' + esc(p[0]) + '">' + esc(p[1]) + '</option>'; }).join('');
        if (sel._dsLast === html) return;
        var cur = sel.value;
        sel._dsLast = html;
        sel.innerHTML = html;
        if (cur && pairs.some(function (p) { return String(p[0]) === cur; })) sel.value = cur;
    }
    function fmtVotes(x) { return S.info && S.info.oneMemberOneVote ? fmtInt(x) : fmtUnits(x); }
    function isSignerAddr(a) { return !!S.info && S.info.signers.some(function (s) { return same(s, a); }); }
    function isOpen(p) { return !p.executed && !p.canceled && (p.state === 0 || p.state === 2); }
    function faucetUrl() {
        if (OVR.faucet) return OVR.faucet;
        var a = document.getElementById('dsFaucetHref');
        return (a && a.getAttribute('href')) || 'https://blockchain.akadal.tr';
    }
    function shareUrl() { return location.origin + location.pathname + '#dao=' + S.daoAddr; }
    function isVisible() { return !!(S.root && S.root.offsetParent !== null); }

    function addrTags(a) {
        var out = '';
        if (same(a, S.account)) out += '<span class="ds-tag me">' + t('you') + '</span>';
        if (S.info) {
            if (same(a, S.info.admin)) out += '<span class="ds-tag founder">' + t('founder') + '</span>';
            if (isSignerAddr(a)) out += '<span class="ds-tag board">' + t('boardTag') + '</span>';
        }
        if (same(a, S.daoAddr)) out += '<span class="ds-tag treasury">' + t('treasuryTag') + '</span>';
        return out;
    }
    function addrHtml(a, noTags) {
        if (!a || a === ZERO) return '<span class="ds-muted">-</span>';
        a = String(a);
        return '<span class="ds-addr"><a class="ds-mono" href="' + CFG.explorer + '/account/' + esc(a) + '" target="_blank" rel="noopener" title="' + esc(a) + '">' + short(esc(a)) + '</a>' +
            '<button type="button" class="ds-icon-btn" data-act="copy" data-val="' + esc(a) + '" title="' + t('copy') + '">⧉</button>' +
            (noTags ? '' : addrTags(a)) + '</span>';
    }
    function txLink(h) {
        return '<a class="ds-mono ds-txlink" href="' + CFG.explorer + '/tx/' + esc(h) + '" target="_blank" rel="noopener">' + short(esc(h)) + ' ↗</a>';
    }
    function copyText(s, msg) {
        function done() { toast(msg || t('copied')); }
        function fallback() {
            var ta = document.createElement('textarea');
            ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch (e) { /* ignore */ }
            document.body.removeChild(ta);
        }
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(s).then(done, function () { fallback(); done(); });
        } else { fallback(); done(); }
    }

    // ------------------------------------------------------------------ errors
    function errName(e) {
        var seen = [];
        function scan(x, depth) {
            if (!x || typeof x !== 'object' || depth > 5 || seen.indexOf(x) >= 0) return null;
            seen.push(x);
            if (x.revert && x.revert.name) return x.revert.name;
            var cands = [x.data, x.data && x.data.data, x.data && x.data.originalError && x.data.originalError.data];
            for (var i = 0; i < cands.length; i++) {
                var d = cands[i];
                if (typeof d === 'string' && /^0x[0-9a-fA-F]{8}/.test(d)) {
                    try { var p = IFACE.parseError(d); if (p) return p.name; } catch (err) { /* not ours */ }
                }
            }
            return scan(x.error, depth + 1) || scan(x.info, depth + 1) || scan(x.cause, depth + 1);
        }
        return scan(e, 0);
    }
    function isRejected(e) {
        var seen = [];
        function scan(x, depth) {
            if (!x || typeof x !== 'object' || depth > 5 || seen.indexOf(x) >= 0) return false;
            seen.push(x);
            if (x.code === 'ACTION_REJECTED' || x.code === 4001) return true;
            return scan(x.error, depth + 1) || scan(x.info, depth + 1) || scan(x.cause, depth + 1);
        }
        return scan(e, 0);
    }
    function friendly(e) {
        if (!e) return t('generic', { m: '?' });
        if (e.message === 'ds-timeout') return t('txTimeout');
        if (e.message === 'ds-reverted') return t('txReverted');
        if (isRejected(e)) return t('rejected');
        var n = errName(e);
        if (n && STR.tr['e_' + n]) return t('e_' + n);
        var msg = String(e.shortMessage || e.message || e);
        if (e.code === 'INSUFFICIENT_FUNDS' || /insufficient funds/i.test(msg)) return t('e_funds');
        return t('generic', { m: esc(msg.slice(0, 200)) });
    }

    // ------------------------------------------------------------------ chain access
    function makeReadProvider() {
        var req = new ethers.FetchRequest(CFG.rpc);
        req.timeout = 20000;
        return new ethers.JsonRpcProvider(req, CFG.chainId, { staticNetwork: true, batchMaxCount: 50 });
    }
    function getEth() {
        var e = window.ethereum;
        if (!e) return null;
        if (e.providers && e.providers.length) {
            for (var i = 0; i < e.providers.length; i++) {
                var p = e.providers[i];
                if (p.isMetaMask && !p.isBraveWallet && !p.isCoinbaseWallet) return p;
            }
        }
        return e;
    }
    function bindWalletEvents() {
        var eth = getEth();
        if (!eth || !eth.on || S.bound) return;
        S.bound = true;
        eth.on('accountsChanged', function (accs) {
            S.account = accs && accs.length ? ethers.getAddress(accs[0]) : null;
            S.signer = null; S.ethBal = null;
            if (S.account) { S.eth = eth; S.bp = new ethers.BrowserProvider(eth); }
            if (S.account && S.chainId == null) {
                eth.request({ method: 'eth_chainId' }).then(function (c) { S.chainId = parseInt(c, 16); renderAll(); }).catch(function () { /* ignore */ });
            }
            fillFirstBoardRow();
            renderAll();
            refresh(true);
        });
        eth.on('chainChanged', function (cid) {
            S.chainId = parseInt(cid, 16);
            S.bp = new ethers.BrowserProvider(eth);
            S.signer = null;
            renderAll();
        });
    }
    async function connect(silent) {
        var eth = getEth();
        if (!eth) { if (!silent) toast(t('noWallet')); renderAll(); return false; }
        try {
            var accs = await eth.request({ method: silent ? 'eth_accounts' : 'eth_requestAccounts' });
            if (!accs || !accs.length) { S.account = null; renderAll(); return false; }
            S.eth = eth;
            S.account = ethers.getAddress(accs[0]);
            S.chainId = parseInt(await eth.request({ method: 'eth_chainId' }), 16);
            S.bp = new ethers.BrowserProvider(eth);
            S.signer = null;
            bindWalletEvents();
            fillFirstBoardRow();
            renderAll();
            refresh(true);
            return true;
        } catch (e) {
            if (!silent) toast(friendly(e));
            return false;
        }
    }
    async function switchChain() {
        var eth = getEth();
        if (!eth) { toast(t('noWallet')); return false; }
        var hex = '0x' + CFG.chainId.toString(16);
        try {
            await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex }] });
        } catch (e) {
            var code = e && (e.code || (e.data && e.data.originalError && e.data.originalError.code));
            if (code === 4902 || /Unrecognized chain|not been added/i.test(String(e && e.message))) {
                try {
                    await eth.request({
                        method: 'wallet_addEthereumChain',
                        params: [{
                            chainId: hex, chainName: CFG.chainName,
                            nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
                            rpcUrls: [CFG.rpc], blockExplorerUrls: [CFG.explorer + '/']
                        }]
                    });
                } catch (e2) { toast(friendly(e2)); return false; }
            } else { toast(friendly(e)); return false; }
        }
        S.chainId = parseInt(await eth.request({ method: 'eth_chainId' }), 16);
        S.bp = new ethers.BrowserProvider(eth);
        S.signer = null;
        renderAll();
        return S.chainId === CFG.chainId;
    }
    async function ensureReady() {
        if (!S.account) { if (!(await connect(false))) return false; }
        if (S.chainId !== CFG.chainId) { if (!(await switchChain())) return false; }
        if (!S.bp) S.bp = new ethers.BrowserProvider(S.eth || getEth());
        if (!S.signer) S.signer = await S.bp.getSigner(S.account);
        return true;
    }
    async function waitReceipt(hash) {
        var start = Date.now();
        for (;;) {
            try {
                var rc = await S.rp.getTransactionReceipt(hash);
                if (rc && rc.blockNumber != null) return rc;
            } catch (e) { /* keep waiting */ }
            if (Date.now() - start > CFG.txTimeoutMs) throw new Error('ds-timeout');
            await sleep(2000);
        }
    }
    // Every write goes through here. Gas is estimated on the read node and padded:
    // Geth estimates against the latest block while the transaction lands in a later one.
    async function sendTx(label, req) {
        if (S.busy) { toast(t('txBusy')); return null; }
        S.busy = true; renderBusy();
        var hash = null;
        try {
            if (!(await ensureReady())) return null;
            setTx('sign', label);
            var value = req.value || 0n;
            var call = { from: S.account, data: req.data || '0x', value: value };
            if (req.to) call.to = req.to;
            var est = await S.rp.estimateGas(call);
            var gas = est * 15n / 10n + 50000n;
            if (gas < 300000n) gas = 300000n;
            var tx = { data: req.data || '0x', value: value, gasLimit: gas };
            if (req.to) tx.to = req.to;
            hash = await S.signer.sendUncheckedTransaction(tx);
            setTx('pending', label, hash);
            var rc = await waitReceipt(hash);
            if (rc.status !== 1) throw new Error('ds-reverted');
            setTx('ok', label, hash);
            toast('✓ ' + label);
            await refresh(true);
            return rc;
        } catch (e) {
            if (window.console) console.warn('[DAO Studio]', label, e);
            setTx('err', label, hash, friendly(e));
            return null;
        } finally {
            S.busy = false; renderBusy();
        }
    }
    function daoTx(label, fn, args, value) {
        return sendTx(label, { to: S.daoAddr, data: IFACE.encodeFunctionData(fn, args || []), value: value || 0n });
    }

    // ------------------------------------------------------------------ loading
    function parseInfo(r) {
        return {
            version: r.version, daoName: r.daoName, template: r.template, charter: r.charter,
            tokenName: r.tokenName, tokenSymbol: r.tokenSymbol, model: Number(r.model),
            oneMemberOneVote: !!r.oneMemberOneVote, transferable: !!r.transferable, admin: r.admin,
            quorumBps: Number(r.quorumBps), approvalBps: Number(r.approvalBps), votingPeriod: Number(r.votingPeriod),
            proposalThreshold: BigInt(r.proposalThreshold), threshold: Number(r.threshold),
            signers: Array.prototype.slice.call(r.signers), totalSupply: BigInt(r.totalSupply),
            treasuryEth: BigInt(r.treasuryEth), treasuryTokens: BigInt(r.treasuryTokens),
            holderCount: Number(r.holderCount), proposalCount: Number(r.proposalCount),
            createdAtBlock: Number(r.createdAtBlock), joinAmount: BigInt(r.joinAmount)
        };
    }
    function parseProposal(v) {
        var p = v.p;
        return {
            id: Number(v.id), proposer: p.proposer, action: Number(p.action), target: p.target, value: BigInt(p.value),
            snapshotBlock: Number(p.snapshotBlock), createdAt: Number(p.createdAt), deadline: Number(p.deadline),
            quorumBps: Number(p.quorumBps), approvalBps: Number(p.approvalBps), executed: !!p.executed, canceled: !!p.canceled,
            forVotes: BigInt(p.forVotes), againstVotes: BigInt(p.againstVotes), abstainVotes: BigInt(p.abstainVotes),
            title: p.title, description: p.description, state: Number(v.state), signatures: Number(v.signatures),
            votable: BigInt(v.votable), viewerVote: Number(v.viewerVote), viewerSigned: !!v.viewerSigned,
            viewerWeight: BigInt(v.viewerWeight)
        };
    }
    async function refresh(force) {
        if (!S.rp) return;
        if (S.refreshing) { if (force) S.again = true; return; }
        S.refreshing = true;
        try {
            var bn = await S.rp.getBlockNumber();
            if (!force && bn === S.block && S.netOk) return;
            var blk = await S.rp.getBlock(bn);
            S.block = bn;
            if (blk) {
                var skew = blk.timestamp - Date.now() / 1000;
                S.skew = Math.abs(skew) > 45 ? skew : 0; // trust the local clock unless it is far off
            }
            var jobs = [];
            if (S.account) jobs.push(S.rp.getBalance(S.account).then(function (b) { S.ethBal = b; }));
            if (S.dao) jobs.push(loadDao());
            await Promise.all(jobs);
            S.netOk = true;
        } catch (e) {
            if (window.console) console.warn('[DAO Studio] refresh', e);
            S.netOk = false;
        } finally {
            S.refreshing = false;
            renderDynamic();
            if (S.again) { S.again = false; setTimeout(function () { refresh(true); }, 50); }
        }
    }
    async function loadDao() {
        var addr = S.daoAddr, c = S.dao, me = S.account || ZERO;
        var r = await Promise.all([
            c.info(), c.balanceOf(me), c.getVotes(me), c.delegates(me), c.hasJoined(me), c.canPropose(me),
            c.getHolders(0, HOLDER_PAGE)
        ]);
        if (addr !== S.daoAddr) return;
        var info = parseInfo(r[0]);
        var meState = { balance: BigInt(r[1]), votes: BigInt(r[2]), delegate: r[3], joined: !!r[4], canPropose: !!r[5] };
        var h = r[6], holders = [], known = {};
        for (var i = 0; i < h[0].length; i++) {
            holders.push({ addr: h[0][i], balance: BigInt(h[1][i]), votes: BigInt(h[2][i]), delegate: h[3][i] });
            known[String(h[0][i]).toLowerCase()] = true;
        }
        // A delegate with no tokens of its own is not in the holder list but still carries votes.
        var extra = [];
        holders.forEach(function (x) {
            var d = String(x.delegate);
            if (!same(d, x.addr) && !known[d.toLowerCase()]) { known[d.toLowerCase()] = true; extra.push(d); }
        });
        var count = info.proposalCount;
        var from = (S.propFrom && S.propFrom <= count) ? S.propFrom : Math.max(1, count - PROP_SHOW + 1);
        var calls = [];
        for (var id = from; id <= count; id += PROP_PAGE) calls.push(c.getProposals(id, Math.min(count, id + PROP_PAGE - 1), me));
        var res = await Promise.all([Promise.all(calls), Promise.all(extra.map(function (a) { return c.getVotes(a); }))]);
        await loadEvents(addr, info.createdAtBlock);
        if (addr !== S.daoAddr) return;
        var props = [];
        res[0].forEach(function (pg) { for (var j = 0; j < pg.length; j++) props.push(parseProposal(pg[j])); });
        S.info = info;
        S.me = meState;
        S.holders = holders;
        S.extraVoters = extra.map(function (a, k) { return { addr: a, balance: 0n, votes: BigInt(res[1][k]), delegate: a }; });
        S.props = props.reverse();
        S.propFromLoaded = count ? from : 0;
    }
    async function loadEvents(addr, createdAt) {
        if (S.evKey !== addr) { S.evKey = addr; S.events = []; S.sigs = {}; S.evFrom = createdAt; }
        var to = S.block;
        if (S.evFrom > to) return;
        var logs = await S.rp.getLogs({ address: addr, fromBlock: S.evFrom, toBlock: to });
        if (S.evKey !== addr) return;
        S.evFrom = to + 1;
        logs.forEach(function (lg) {
            var ev = null;
            try { ev = IFACE.parseLog(lg); } catch (e) { ev = null; }
            if (!ev) return;
            if (ev.name === 'Signed' || ev.name === 'Unsigned') {
                var pid = Number(ev.args.id), set = S.sigs[pid] || (S.sigs[pid] = {});
                if (ev.name === 'Signed') set[String(ev.args.signer).toLowerCase()] = true;
                else delete set[String(ev.args.signer).toLowerCase()];
            }
            S.events.push({ name: ev.name, args: ev.args, block: lg.blockNumber, tx: lg.transactionHash });
        });
        if (S.events.length > 400) S.events = S.events.slice(-400);
    }

    // ------------------------------------------------------------------ my DAOs (localStorage)
    function loadMyDaos() {
        try {
            var x = JSON.parse(localStorage.getItem('ds-daos') || '[]');
            return Array.isArray(x) ? x.filter(function (d) { return d && typeof d.a === 'string' && ethers.isAddress(d.a); }) : [];
        } catch (e) { return []; }
    }
    function rememberDao(a, n, s, k, mine) {
        var all = loadMyDaos();
        var old = all.filter(function (d) { return same(d.a, a); })[0];
        var list = all.filter(function (d) { return !same(d.a, a); });
        list.unshift({ a: a, n: String(n || '').slice(0, 64), s: String(s || '').slice(0, 11), k: String(k || '').slice(0, 64), mine: !!(mine || (old && old.mine)), at: Date.now() });
        try { localStorage.setItem('ds-daos', JSON.stringify(list.slice(0, 30))); } catch (e) { /* private mode */ }
    }
    function forgetDao(a) {
        var list = loadMyDaos().filter(function (d) { return !same(d.a, a); });
        try { localStorage.setItem('ds-daos', JSON.stringify(list)); } catch (e) { /* ignore */ }
        renderFindLists();
    }
    function hashDao() {
        var m = /(?:^#|[#&])dao=(0x[0-9a-fA-F]{40})/.exec(location.hash || '');
        return m ? m[1] : null;
    }
    function setHash(a) {
        try { history.replaceState(null, '', a ? '#dao=' + a : location.pathname + location.search); }
        catch (e) { if (a) location.hash = 'dao=' + a; }
    }

    // ------------------------------------------------------------------ open / close
    async function openDao(input, silent) {
        var a = normAddr(input);
        if (!a) { if (!silent) toast(t('badAddr')); return false; }
        try {
            var code = await S.rp.getCode(a);
            if (!code || code === '0x') { if (!silent) toast(t('notContract')); return false; }
            var c = new ethers.Contract(a, ART.abi, S.rp);
            var ver = '';
            try { ver = await c.VERSION(); } catch (e) { ver = ''; }
            if (String(ver).indexOf('AkadalDAO/') !== 0) { if (!silent) toast(t('notDao')); return false; }
            if (ver !== ART.version) { if (!silent) toast(t('oldDao')); return false; }
            S.daoAddr = a; S.dao = c; S.info = null; S.me = null; S.props = []; S.holders = []; S.extraVoters = [];
            S.propFrom = 0; S.propFromLoaded = 0; S.evKey = null; S.events = []; S.sigs = {}; S.filter = 'all';
            S.builtFor = null;
            try { localStorage.setItem('ds-last', a); } catch (e) { /* ignore */ }
            setHash(a);
            S.tab = 'overview';
            showTab('overview');
            renderDynamic();
            await refresh(true);
            return true;
        } catch (e) {
            if (window.console) console.warn('[DAO Studio] open', e);
            if (!silent) toast(friendly(e));
            return false;
        }
    }
    function closeDao() {
        S.daoAddr = null; S.dao = null; S.info = null; S.me = null; S.props = []; S.holders = []; S.extraVoters = [];
        S.evKey = null; S.events = []; S.sigs = {}; S.builtFor = null;
        try { localStorage.removeItem('ds-last'); } catch (e) { /* ignore */ }
        setHash(null);
        showTab('find');
        renderAll();
    }

    // ------------------------------------------------------------------ shell
    function buildShell() {
        S.root.innerHTML =
            '<div class="ds-bar ds-walletbar" id="dsWallet"></div>' +
            '<div class="ds-bar ds-daobar" id="dsDaoBar" hidden></div>' +
            '<div class="ds-tabs" id="dsTabs" role="tablist"></div>' +
            '<div class="ds-tx" id="dsTx" hidden></div>' +
            TABS.map(function (k) { return '<div class="ds-panel" id="dsP-' + k + '" hidden></div>'; }).join('');
        buildCreate();
        buildFind();
        S.builtFor = null;
        showTab(S.tab);
        renderTx();
    }
    function showTab(k) {
        if (DAO_TABS.indexOf(k) >= 0 && !S.daoAddr) k = 'create';
        S.tab = k;
        TABS.forEach(function (x) { var p = $('dsP-' + x); if (p) p.hidden = x !== k; });
        renderTabs();
        if (k === 'find') renderFindLists();
        tick();
    }
    function renderAll() {
        renderWallet(); renderDaoBar(); renderTabs(); renderTx(); renderDynamic();
    }
    function renderBusy() {
        if (S.root) S.root.classList.toggle('ds-busy', S.busy);
    }
    function renderWallet() {
        var el = $('dsWallet');
        if (!el) return;
        var h = '<span class="ds-brand">⛓️ ' + t('title') + '</span><span class="ds-grow"></span>';
        if (!S.netOk) h += '<span class="ds-pill bad">⚠️ ' + t('netDown') + '</span>';
        else if (S.block) h += '<span class="ds-pill" title="' + esc(CFG.rpc) + '">' + esc(CFG.chainName) + ' · ' + t('block') + ' #' + fmtInt(S.block) + '</span>';
        var eth = getEth();
        if (!eth) h += '<span class="ds-pill warn" title="' + esc(t('noWallet')) + '">🦊 ' + t('noWalletShort') + '</span>';
        else if (!S.account) h += '<button type="button" class="btn btn-sm btn-orange" data-act="connect">🦊 ' + t('connect') + '</button>';
        else {
            if (S.chainId !== CFG.chainId) h += '<button type="button" class="btn btn-sm btn-red" data-act="switch-net">⚠️ ' + t('switchNet') + '</button>';
            h += '<span class="ds-pill ok">🦊 ' + addrHtml(S.account, true) + '</span>';
            h += '<span class="ds-pill">' + (S.ethBal == null ? '…' : fmtUnits(S.ethBal, 4)) + ' ETH</span>';
        }
        h += '<a class="btn btn-sm btn-ghost" href="' + esc(faucetUrl()) + '" target="_blank" rel="noopener" title="' + esc(t('faucetHint')) + '">🚰 ' + t('faucet') + '</a>';
        h += '<button type="button" class="btn btn-sm btn-ghost ds-lang" data-act="lang">' + (S.lang === 'tr' ? 'EN' : 'TR') + '</button>';
        setHtml(el, h);
    }
    function renderDaoBar() {
        var el = $('dsDaoBar');
        if (!el) return;
        if (!S.daoAddr) { el.hidden = true; return; }
        el.hidden = false;
        var i = S.info;
        var h = '<span class="ds-dao-icon">' + (i ? tplIcon(i.template) : '🏛️') + '</span>' +
            '<div class="ds-dao-id"><div class="ds-dao-name">' + (i ? esc(i.daoName) + ' <span class="ds-muted">(' + esc(i.tokenSymbol) + ')</span>' : t('loading')) + '</div>' +
            '<div class="ds-mono ds-muted ds-dao-addr">' + S.daoAddr + '</div></div>' +
            (i ? '<span class="ds-pill">' + modelName(i.model) + '</span>' : '') +
            '<span class="ds-grow"></span>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="copy" data-val="' + S.daoAddr + '">⧉ ' + t('copyAddr') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="share">🔗 ' + t('share') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="watch-asset">🦊 ' + t('addToken') + '</button>' +
            '<a class="btn btn-sm btn-ghost" href="' + CFG.explorer + '/account/' + S.daoAddr + '" target="_blank" rel="noopener">↗ ' + t('explorer') + '</a>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="close-dao" title="' + t('remove') + '">✕</button>';
        setHtml(el, h);
    }
    function renderTabs() {
        var el = $('dsTabs');
        if (!el) return;
        var open = S.daoAddr ? S.props.filter(isOpen).length : 0;
        var h = TABS.map(function (k) {
            var dis = DAO_TABS.indexOf(k) >= 0 && !S.daoAddr;
            var label = t('tab_' + k);
            if (k === 'proposals' && open) label += ' <span class="ds-count">' + open + '</span>';
            return '<button type="button" role="tab" class="ds-tab' + (S.tab === k ? ' active' : '') + '" data-act="tab" data-tab="' + k + '"' +
                (dis ? ' disabled title="' + esc(t('needDao')) + '"' : '') + '>' + label + '</button>';
        }).join('');
        setHtml(el, h);
    }
    function setTx(kind, label, hash, msg) {
        S.tx = { kind: kind, label: label, hash: hash, msg: msg || '' };
        renderTx();
    }
    function renderTx() {
        var el = $('dsTx');
        if (!el) return;
        var x = S.tx;
        if (!x) { el.hidden = true; return; }
        el.hidden = false;
        el.className = 'ds-tx ' + x.kind;
        var icon = (x.kind === 'sign' || x.kind === 'pending') ? '<span class="ds-spinner"></span>' : (x.kind === 'ok' ? '✅' : '⛔');
        var text = x.kind === 'sign' ? t('txSign', { l: esc(x.label) }) : x.kind === 'pending' ? t('txPending', { l: esc(x.label) }) :
            x.kind === 'ok' ? t('txOk', { l: esc(x.label) }) : t('txErr', { l: esc(x.label) }) + ' ' + x.msg;
        el.innerHTML = '<span class="ds-tx-icon">' + icon + '</span><span class="ds-tx-text">' + text + '</span>' +
            (x.hash ? txLink(x.hash) : '') +
            (x.kind === 'ok' || x.kind === 'err' ? '<button type="button" class="ds-icon-btn" data-act="tx-close" title="' + t('remove') + '">✕</button>' : '');
    }

    // ------------------------------------------------------------------ create
    function buildCreate() {
        var el = $('dsP-create');
        var tpls = TPL.map(function (tp) {
            var L = tp[S.lang] || tp.tr;
            return '<button type="button" class="ds-tpl" data-act="tpl" data-key="' + tp.key + '">' +
                '<span class="ds-tpl-top"><span class="ds-tpl-icon">' + tp.icon + '</span><span class="ds-tpl-badge">' + esc(L.badge) + '</span></span>' +
                '<span class="ds-tpl-title">' + esc(L.title) + '</span>' +
                '<span class="ds-tpl-short">' + esc(L.short) + '</span>' +
                '<span class="ds-tpl-kind">' + esc(kindName(tp.kind)) + ' · ' + modelName(tp.model) + '</span></button>';
        }).join('');
        var num = function (id) { return '<input id="' + id + '" type="number" min="0" step="any" class="form-input form-input-sm">'; };
        el.innerHTML =
            '<div class="card"><div class="card-title">1. ' + t('step1') + '</div><div class="ds-tpl-grid">' + tpls + '</div>' +
            '<div id="dsTplInfo" class="ds-tpl-info"></div></div>' +
            '<div class="card"><div class="card-title">2. ' + t('step2') + '</div>' +
            '<div class="ds-row">' +
            field('dsCName', t('daoName'), '<input id="dsCName" class="form-input form-input-sm" maxlength="64">', 'ds-wide') +
            field('dsCTokenName', t('tokenName'), '<input id="dsCTokenName" class="form-input form-input-sm" maxlength="64">', 'ds-wide') +
            field('dsCSymbol', t('symbol'), '<input id="dsCSymbol" class="form-input form-input-sm" maxlength="11">', 'ds-narrow') +
            '</div>' +
            field('dsCCharter', t('charter'), '<textarea id="dsCCharter" class="form-input form-textarea ds-textarea" rows="3" maxlength="2000" placeholder="' + esc(t('charterPh')) + '"></textarea>') +
            '</div>' +
            '<div class="card"><div class="card-title">3. ' + t('step3') + '</div><div class="ds-radio-cards">' +
            [0, 2, 1].map(function (m) {
                return '<label class="ds-radio-card"><input type="radio" name="dsCModel" value="' + m + '"><span><strong>' + modelName(m) + '</strong><span>' + t('model' + m + 'd') + '</span></span></label>';
            }).join('') + '</div></div>' +
            '<div class="card" id="dsCVoteCard"><div class="card-title">4. ' + t('step4') + '</div>' +
            '<div class="ds-radio-cards">' +
            '<label class="ds-radio-card"><input type="radio" name="dsCWeight" value="token"><span><strong>' + t('wToken') + '</strong><span>' + t('wTokenD') + '</span></span></label>' +
            '<label class="ds-radio-card"><input type="radio" name="dsCWeight" value="member"><span><strong>' + t('wMember') + '</strong><span>' + t('wMemberD') + '</span></span></label>' +
            '</div>' +
            '<label class="ds-check"><input type="checkbox" id="dsCTransferable"> <span>' + t('transferable') + '</span></label>' +
            '<div class="ds-help" id="dsCTransferNote" hidden>' + t('transferableLocked') + '</div>' +
            '<div class="ds-row">' +
            field('dsCQuorum', t('quorum'), '<input id="dsCQuorum" type="number" min="0" max="100" step="1" class="form-input form-input-sm">', '', t('quorumHelp')) +
            field('dsCApproval', t('approval'), '<select id="dsCApproval" class="form-input form-input-sm">' + approvalOptions() + '</select>', '', t('approvalHelp')) +
            field('dsCPeriod', t('period'), '<select id="dsCPeriod" class="form-input form-input-sm">' + periodOptions() + '</select>') +
            field('dsCPT', t('pthreshold'), num('dsCPT'), '', t('pthresholdHelp')) +
            '</div></div>' +
            '<div class="card" id="dsCBoardCard"><div class="card-title">5. ' + t('step5') + '</div>' +
            '<div id="dsCBoardRows"></div>' +
            '<div class="ds-actions">' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="board-me">+ ' + t('boardAddMe') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="board-accounts">+ ' + t('boardAddAccounts') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="board-add">+ ' + t('boardAddRow') + '</button>' +
            '</div>' +
            '<div class="ds-row ds-mrow">' + field('dsCM', t('boardThreshold'), '<select id="dsCM" class="form-input form-input-sm"></select>', 'ds-narrow') +
            '<div class="ds-mofn" id="dsCMofN"></div></div>' +
            '<p class="ds-help">' + t('boardHelp') + '</p></div>' +
            '<div class="card"><div class="card-title">6. ' + t('step6') + '</div>' +
            '<div class="ds-row">' +
            field('dsCFounder', t('founderTokens'), num('dsCFounder')) +
            field('dsCTreasury', t('treasuryTokens'), num('dsCTreasury')) +
            field('dsCEth', t('ethDeposit'), num('dsCEth')) +
            '</div>' +
            '<div class="ds-joinrow"><label class="ds-check"><input type="checkbox" id="dsCJoinOn"> <span>' + t('joinOpen') + '</span></label>' +
            '<input id="dsCJoin" type="number" min="0" step="any" class="form-input form-input-sm ds-join-amt"></div>' +
            '<p class="ds-help">' + t('joinHelp') + '</p>' +
            field('dsCMembers', t('membersList'), '<textarea id="dsCMembers" class="form-input form-textarea ds-textarea ds-mono" rows="4" placeholder="' + esc(t('membersPh')) + '"></textarea>') +
            '<div class="ds-row">' + field('dsCMemberAmt', t('memberDefault'), num('dsCMemberAmt'), 'ds-narrow') + '</div>' +
            '</div>' +
            '<div class="card ds-deploy-card"><div class="card-title">7. ' + t('step7') + '</div>' +
            '<div id="dsCSummary" class="ds-summary"></div><div id="dsCErrors" class="ds-errors"></div>' +
            '<button type="button" class="btn btn-purple btn-full" data-act="deploy" data-tx="1">🏛️ ' + t('deploy') + '</button>' +
            '<div id="dsCResult"></div></div>';
        applyTemplate(S.tplKey);
    }
    function renderTplInfo(tp) {
        var L = tp[S.lang] || tp.tr;
        var h = '<div class="ds-tpl-desc"><strong>' + tp.icon + ' ' + esc(L.title) + '.</strong> ' + esc(L.desc) + '</div>';
        if (L.real) h += '<div class="ds-tpl-note"><strong>' + t('tplReal') + ':</strong> ' + esc(L.real) + '</div>';
        if (L.tryIt) h += '<div class="ds-tpl-note"><strong>' + t('tplTry') + ':</strong> ' + esc(L.tryIt) + '</div>';
        setHtml($('dsTplInfo'), h);
    }
    function applyTemplate(key) {
        var tp = findTpl(key) || TPL[0];
        if (!tp) return;
        S.tplKey = tp.key;
        var L = tp[S.lang] || tp.tr;
        val('dsCName', L.daoName); val('dsCTokenName', L.tokenName); val('dsCSymbol', L.symbol); val('dsCCharter', L.charter);
        setRadio('dsCModel', tp.model);
        setRadio('dsCWeight', tp.weighting);
        $('dsCTransferable').checked = !!tp.transferable;
        val('dsCQuorum', tp.quorum);
        ensureOption($('dsCApproval'), tp.approval, approvalLabel(tp.approval)); val('dsCApproval', tp.approval);
        ensureOption($('dsCPeriod'), tp.period, fmtDur(tp.period)); val('dsCPeriod', tp.period);
        val('dsCPT', tp.proposalThreshold);
        val('dsCFounder', tp.founderTokens); val('dsCTreasury', tp.treasuryTokens); val('dsCEth', tp.eth);
        val('dsCMemberAmt', tp.memberTokens || 1);
        $('dsCJoinOn').checked = tp.model !== 1 && tp.memberTokens > 0;
        val('dsCJoin', tp.memberTokens || 1);
        val('dsCMembers', '');
        var n = tp.board ? tp.board.size : 3, rows = [];
        for (var i = 0; i < n; i++) rows.push(i === 0 && S.account ? S.account : '');
        setBoardRows(rows, tp.board ? tp.board.threshold : 2);
        S.root.querySelectorAll('#dsP-create .ds-tpl').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-key') === tp.key); });
        renderTplInfo(tp);
        setHtml($('dsCResult'), '');
        updateCreateForm();
    }
    function boardRowHtml(a, i) {
        return '<div class="ds-board-row"><span class="ds-board-n">' + (i + 1) + '</span>' +
            '<input class="form-input form-input-sm ds-mono ds-board-addr" placeholder="0x… ' + esc(t('boardRowPh')) + '" value="' + esc(a || '') + '">' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="board-del" title="' + t('remove') + '">✕</button></div>';
    }
    function setBoardRows(addrs, m) {
        setHtml($('dsCBoardRows'), addrs.map(boardRowHtml).join(''));
        updateMSelect(m);
    }
    function boardInputs() { return Array.prototype.slice.call(S.root.querySelectorAll('#dsCBoardRows .ds-board-addr')); }
    function boardAddrs() { return boardInputs().map(function (x) { return x.value.trim(); }); }
    function addBoardRow(a) {
        var box = $('dsCBoardRows');
        var n = boardInputs().length;
        if (n >= 20) { toast(t('errBoardMax')); return; }
        box.insertAdjacentHTML('beforeend', boardRowHtml(a, n));
        box._dsLast = null;
        updateMSelect();
        renderCreateSummary();
    }
    function putInBoard(a) {
        if (boardAddrs().some(function (x) { return same(x, a); })) return;
        var emptyRow = boardInputs().filter(function (x) { return !x.value.trim(); })[0];
        if (emptyRow) { emptyRow.value = a; $('dsCBoardRows')._dsLast = null; }
        else addBoardRow(a);
    }
    function fillFirstBoardRow() {
        if (!S.account || !$('dsCBoardRows')) return;
        var ins = boardInputs();
        if (ins.length && ins.every(function (x) { return !x.value.trim(); })) { ins[0].value = S.account; $('dsCBoardRows')._dsLast = null; }
        renderCreateSummary();
    }
    async function addBoardAccounts() {
        var eth = getEth();
        if (!eth) { toast(t('noWallet')); return; }
        if (!S.account && !(await connect(false))) return;
        var accs = [];
        try { accs = await eth.request({ method: 'eth_accounts' }); } catch (e) { accs = []; }
        if (!accs.length) { toast(t('noAccounts')); return; }
        accs.forEach(function (a) { putInBoard(ethers.getAddress(a)); });
        updateMSelect();
        renderCreateSummary();
    }
    function updateMSelect(m) {
        var sel = $('dsCM');
        if (!sel) return;
        var n = boardInputs().length;
        var cur = m != null ? Number(m) : parseInt(sel.value, 10);
        if (!(cur >= 1)) cur = Math.max(1, Math.ceil(n / 2));
        if (cur > n) cur = Math.max(1, n);
        var opts = '';
        for (var i = 1; i <= Math.max(n, 1); i++) opts += '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + i + '</option>';
        sel.innerHTML = opts;
        sel.value = String(cur);
        $('dsCMofN').textContent = t('boardMofN', { n: n, m: n ? cur : 0 });
    }
    function updateCreateForm() {
        var model = parseInt(radioVal('dsCModel'), 10);
        if (!(model >= 0)) model = 0;
        var member = radioVal('dsCWeight') === 'member';
        $('dsCVoteCard').hidden = model === 1;
        $('dsCBoardCard').hidden = model === 0;
        var tr = $('dsCTransferable');
        if (member) tr.checked = false;
        tr.disabled = member;
        $('dsCTransferNote').hidden = !member;
        S.root.querySelectorAll('input[name="dsCModel"]').forEach(function (r) { r.closest('.ds-radio-card').classList.toggle('active', r.checked); });
        S.root.querySelectorAll('input[name="dsCWeight"]').forEach(function (r) { r.closest('.ds-radio-card').classList.toggle('active', r.checked); });
        $('dsCJoin').disabled = !$('dsCJoinOn').checked;
        renderCreateSummary();
    }
    function parseAddressList(text, defAmt, errs) {
        var map = {}, order = [];
        String(text || '').split(/\r?\n/).forEach(function (line) {
            var s = line.trim();
            if (!s) return;
            var m = s.match(/0x[0-9a-fA-F]{40}/);
            var a = m ? normAddr(m[0]) : null;
            if (!a) { errs.push(t('errMemberLine', { a: esc(s.slice(0, 60)) })); return; }
            var rest = (s.slice(0, m.index) + ' ' + s.slice(m.index + 42)).replace(/^[\s,;:=\t]+|[\s,;:=\t]+$/g, '');
            var amt = rest ? parseAmt(rest, false) : defAmt;
            if (amt == null || amt === 0n) { errs.push(t('errMemberLine', { a: esc(s.slice(0, 60)) })); return; }
            var k = a.toLowerCase();
            if (!map[k]) { map[k] = { a: a, v: 0n }; order.push(k); }
            map[k].v += amt;
        });
        return { addrs: order.map(function (k) { return map[k].a; }), amounts: order.map(function (k) { return map[k].v; }) };
    }
    function readCreateForm() {
        var errs = [], f = {};
        f.name = $('dsCName').value.trim();
        f.tokenName = $('dsCTokenName').value.trim();
        f.symbol = $('dsCSymbol').value.trim();
        f.charter = $('dsCCharter').value.trim();
        f.model = parseInt(radioVal('dsCModel'), 10);
        if (!(f.model >= 0 && f.model <= 2)) f.model = 0;
        f.member = f.model !== 1 && radioVal('dsCWeight') === 'member';
        f.transferable = f.member ? false : $('dsCTransferable').checked;
        if (bytesLen(f.name) < 1 || bytesLen(f.name) > 64) errs.push(t('errName'));
        if (bytesLen(f.tokenName) < 1 || bytesLen(f.tokenName) > 64) errs.push(t('errTokenName'));
        if (bytesLen(f.symbol) < 1 || bytesLen(f.symbol) > 11) errs.push(t('errSymbol'));
        if (bytesLen(f.charter) > 2000) errs.push(t('errCharter'));
        if (f.model === 1) {
            // A board DAO never votes; the contract still wants valid rules.
            f.quorumBps = 0; f.approvalBps = 5000; f.period = 300; f.pt = 0n;
        } else {
            var qs = $('dsCQuorum').value, q = Number(qs);
            if (qs === '' || !(q >= 0 && q <= 100)) errs.push(t('errQuorum'));
            f.quorumBps = Math.round(q * 100) || 0;
            f.approvalBps = parseInt($('dsCApproval').value, 10);
            f.period = parseInt($('dsCPeriod').value, 10);
            f.pt = parseAmt($('dsCPT').value, true);
            if (f.pt == null) { errs.push(t('errAmount', { a: t('pthreshold') })); f.pt = 0n; }
        }
        f.signers = []; f.m = 0;
        if (f.model !== 0) {
            var rows = boardAddrs(), seen = {};
            if (!rows.length) errs.push(t('errBoardEmpty'));
            if (rows.length > 20) errs.push(t('errBoardMax'));
            rows.forEach(function (a) {
                var g = normAddr(a);
                if (!g) { errs.push(t('errBoardAddr', { a: esc(a || t('empty')) })); return; }
                if (seen[g]) errs.push(t('errBoardDup', { a: short(g) }));
                seen[g] = true;
                f.signers.push(g);
            });
            f.m = parseInt($('dsCM').value, 10);
            if (!(f.m >= 1 && f.m <= rows.length)) errs.push(t('errM'));
        }
        f.founder = parseAmt($('dsCFounder').value, true);
        if (f.founder == null) { errs.push(t('errAmount', { a: t('founderTokens') })); f.founder = 0n; }
        f.treasury = parseAmt($('dsCTreasury').value, true);
        if (f.treasury == null) { errs.push(t('errAmount', { a: t('treasuryTokens') })); f.treasury = 0n; }
        f.eth = parseAmt($('dsCEth').value, true);
        if (f.eth == null) { errs.push(t('errAmount', { a: t('ethDeposit') })); f.eth = 0n; }
        f.joinOn = $('dsCJoinOn').checked;
        f.join = 0n;
        if (f.joinOn) {
            f.join = parseAmt($('dsCJoin').value, false);
            if (f.join == null) { errs.push(t('errJoin')); f.join = 0n; }
        }
        var def = parseAmt($('dsCMemberAmt').value, false);
        var lst = parseAddressList($('dsCMembers').value, def, errs);
        f.listCount = lst.addrs.length;
        f.listTotal = lst.amounts.reduce(function (s, x) { return s + x; }, 0n);
        var holders = lst.addrs.slice(), amounts = lst.amounts.slice();
        if (f.founder > 0n) {
            if (!S.account) errs.push(t('errFounderWallet'));
            else {
                var idx = -1;
                holders.forEach(function (a, k) { if (same(a, S.account)) idx = k; });
                if (idx >= 0) amounts[idx] += f.founder;
                else { holders.unshift(S.account); amounts.unshift(f.founder); }
            }
        }
        f.holders = holders; f.amounts = amounts;
        if (holders.length > 200) errs.push(t('errMembersMax'));
        if (f.model !== 1 && !holders.length && !(f.joinOn && f.join > 0n)) errs.push(t('errNoVoters'));
        f.errs = errs;
        return f;
    }
    function rulesSentences(r) {
        var out = [], sym = esc(r.symbol || '');
        if (r.model !== 1) {
            out.push(r.member ? t('rMember') : t('rToken'));
            out.push(t('rPass', { q: pctFmt(r.quorumBps), a: approvalSentence(r.approvalBps) }));
            out.push(t('rPeriod', { p: fmtDur(r.period) }));
            out.push(t(r.model === 2 ? 'rPropose2' : 'rPropose0', { n: fmtUnits(r.pt > 0n ? r.pt : ethers.parseUnits('1', 18)), s: sym }));
            out.push(t('rSnapshot'));
        }
        if (r.model === 0) out.push(t('rExec0'));
        if (r.model === 1) out.push(t('rExec1', { n: r.n, m: r.m }));
        if (r.model === 2) out.push(t('rExec2', { n: r.n, m: r.m }));
        if (r.model !== 1 && !r.member) out.push(r.transferable ? t('rTransferable') : t('rNonTransferable'));
        if (r.join && r.join > 0n) out.push(t('rJoin', { a: fmtUnits(r.join), s: sym }));
        if (r.founder === 'draft') out.push(t('rFounderDraft'));
        else if (r.founder === 'none') out.push(t('rNoFounder'));
        else if (r.founder === 'live') out.push(t('rFounderLive'));
        return out;
    }
    function renderCreateSummary() {
        if (!$('dsCSummary')) return;
        var f = readCreateForm(), sym = esc(f.symbol);
        var r = rulesSentences({
            model: f.model, member: f.member, transferable: f.transferable, quorumBps: f.quorumBps, approvalBps: f.approvalBps,
            period: f.period, pt: f.pt, n: f.signers.length || boardInputs().length, m: f.m, join: f.join, symbol: f.symbol, founder: 'draft'
        });
        var dist = [];
        if (f.founder > 0n) dist.push(t('distFounder', { a: fmtUnits(f.founder), s: sym }));
        if (f.listCount) dist.push(t('distMembers', { n: f.listCount, a: fmtUnits(f.listTotal), s: sym }));
        if (f.treasury > 0n) dist.push(t('distTreasury', { a: fmtUnits(f.treasury), s: sym }));
        if (f.joinOn && f.join > 0n) dist.push(t('distJoin', { a: fmtUnits(f.join), s: sym }));
        if (f.eth > 0n) dist.push(t('distEth', { a: fmtUnits(f.eth, 6) }));
        if (!dist.length) dist.push(t('distNone'));
        setHtml($('dsCSummary'), '<ul class="ds-rules">' + r.map(li).join('') + '<li><strong>' + t('distTitle') + ':</strong> ' + dist.join(', ') + '.</li></ul>');
        setHtml($('dsCErrors'), f.errs.length ? '<ul>' + f.errs.map(li).join('') + '</ul>' : '');
        var mofn = $('dsCMofN');
        if (mofn) mofn.textContent = t('boardMofN', { n: boardInputs().length, m: parseInt($('dsCM').value, 10) || 0 });
    }
    async function deploy() {
        var f = readCreateForm();
        if (f.errs.length) { renderCreateSummary(); toast(t('fixErrors')); return; }
        if (!(await ensureReady())) return;
        f = readCreateForm(); // the founder's address is known only after connecting
        if (f.errs.length) { renderCreateSummary(); toast(t('fixErrors')); return; }
        var cfg = {
            daoName: f.name, template: S.tplKey, charter: f.charter, tokenName: f.tokenName, tokenSymbol: f.symbol,
            model: f.model, oneMemberOneVote: f.member, transferable: f.transferable,
            quorumBps: f.quorumBps, approvalBps: f.approvalBps, votingPeriod: f.period, proposalThreshold: f.pt,
            signers: f.signers, threshold: f.m, holders: f.holders, amounts: f.amounts,
            treasuryTokens: f.treasury, joinAmount: f.join
        };
        var factory = new ethers.ContractFactory(ART.abi, ART.bytecode);
        var dtx = await factory.getDeployTransaction(cfg);
        var rc = await sendTx(t('deployLabel'), { data: dtx.data, value: f.eth });
        if (rc && rc.contractAddress) {
            var a = ethers.getAddress(rc.contractAddress);
            rememberDao(a, f.name, f.symbol, S.tplKey, true);
            setHtml($('dsCResult'), '<div class="info-box info-green ds-result"><strong>✅ ' + t('deployed') + '</strong> ' +
                t('deployedAddr', { a: '<span class="ds-mono">' + a + '</span>' }) +
                ' <button type="button" class="btn btn-sm btn-ghost" data-act="open" data-val="' + a + '">' + t('open') + '</button></div>');
            await openDao(a);
        }
    }

    // ------------------------------------------------------------------ find
    function buildFind() {
        $('dsP-find').innerHTML =
            '<div class="card"><div class="card-title">🔎 ' + t('findTitle') + '</div>' +
            '<div class="ds-inline"><input id="dsFindAddr" class="form-input form-input-sm ds-mono" placeholder="' + esc(t('findPh')) + '">' +
            '<button type="button" class="btn btn-sm btn-blue" data-act="open">' + t('open') + '</button></div></div>' +
            '<div class="card"><div class="card-title">🗂️ ' + t('myDaos') + '</div><div id="dsFindMine"></div></div>' +
            '<div class="card"><div class="ds-list-head"><div class="card-title">⛓️ ' + t('chainDaos') + '</div>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="scan">🔄 ' + t('scan') + '</button></div>' +
            '<div id="dsFindChain"></div></div>';
        renderFindLists();
    }
    function renderFindLists() {
        var mineEl = $('dsFindMine');
        if (!mineEl) return;
        var mine = loadMyDaos();
        setHtml(mineEl, mine.length ? '<ul class="ds-dao-list">' + mine.map(function (d) {
            var a = esc(d.a);
            return '<li><button type="button" class="ds-link-btn" data-act="open" data-val="' + a + '">' + tplIcon(d.k) + ' <strong>' + esc(d.n) + '</strong> <span class="ds-muted">(' + esc(d.s) + ')</span></button>' +
                '<span class="ds-mono ds-muted">' + short(a) + '</span>' + (d.mine ? '<span class="ds-tag founder">' + t('founder') + '</span>' : '') +
                (same(d.a, S.daoAddr) ? '<span class="ds-tag me">●</span>' : '') +
                '<button type="button" class="ds-icon-btn" data-act="forget" data-val="' + a + '" title="' + t('forget') + '">✕</button></li>';
        }).join('') + '</ul>' : '<p class="ds-empty">' + t('noMyDaos') + '</p>');
        var c = S.chainDaos, h = '';
        if (S.scanning) h = '<p class="ds-empty"><span class="ds-spinner"></span> ' + t('scanning') + '</p>';
        else if (c && !c.length) h = '<p class="ds-empty">' + t('noChainDaos') + '</p>';
        else if (c) {
            h = '<div class="table-wrap"><table class="ds-table"><thead><tr><th>DAO</th><th>' + t('model') + '</th><th>' + t('founder') + '</th><th class="r">' + t('block') + '</th><th></th></tr></thead><tbody>' +
                c.map(function (d) {
                    return '<tr><td>' + tplIcon(d.template) + ' ' + esc(d.name) + '</td><td>' + modelName(d.model) + '</td><td>' + addrHtml(d.admin) + '</td>' +
                        '<td class="r">#' + fmtInt(d.block) + '</td><td><button type="button" class="btn btn-sm btn-ghost" data-act="open" data-val="' + d.addr + '">' + t('open') + '</button></td></tr>';
                }).join('') + '</tbody></table></div>';
        }
        setHtml($('dsFindChain'), h);
    }
    async function scanChain() {
        if (S.scanning) return;
        S.scanning = true; renderFindLists();
        try {
            var topic = IFACE.getEvent('DAOCreated').topicHash;
            var logs = await S.rp.getLogs({ topics: [topic], fromBlock: 0, toBlock: 'latest' });
            var list = [];
            logs.forEach(function (lg) {
                try {
                    var ev = IFACE.parseLog(lg);
                    if (ev && ev.args.template !== 'test') {
                        list.push({ addr: lg.address, admin: ev.args.admin, name: ev.args.daoName, template: ev.args.template, model: Number(ev.args.model), block: lg.blockNumber });
                    }
                } catch (e) { /* another contract's event */ }
            });
            list.reverse();
            S.chainDaos = list.slice(0, 200);
        } catch (e) {
            toast(friendly(e));
        }
        S.scanning = false;
        renderFindLists();
    }

    // ------------------------------------------------------------------ DAO panels (built once per DAO, account, language)
    function buildDaoPanels() {
        var i = S.info;
        if (!i) return;
        DAO_TABS.forEach(function (k) { var p = $('dsP-' + k); if (p) p._dsLast = null; });
        var sym = esc(i.tokenSymbol);
        // overview
        $('dsP-overview').innerHTML =
            '<div id="dsOvStart"></div>' +
            '<div class="ds-grid2">' +
            '<div class="card" id="dsOvIdentity"></div>' +
            '<div class="card" id="dsOvRules"></div>' +
            '<div class="card"><div id="dsOvTreasury"></div>' +
            '<div class="ds-inline ds-mt"><input id="dsDepAmt" type="number" min="0" step="any" class="form-input form-input-sm" placeholder="0.01 ETH">' +
            '<button type="button" class="btn btn-sm btn-gold" data-act="deposit" data-tx="1">🏦 ' + t('deposit') + '</button></div></div>' +
            '<div class="card" id="dsOvToken"></div>' +
            '<div class="card" id="dsOvMe"></div>' +
            (i.model !== 0 ? '<div class="card" id="dsOvBoard"></div>' : '') +
            '</div>';
        // proposals
        var tpl = findTpl(i.template), L = tpl ? (tpl[S.lang] || tpl.tr) : null;
        var allowed = ACTIONS_BY_MODEL[i.model] || ACTIONS_BY_MODEL[0];
        var chips = (L && L.examples ? L.examples : []).map(function (ex, k) {
            if (allowed.indexOf(ex.action) < 0) return '';
            return '<button type="button" class="ds-chip" data-act="chip" data-i="' + k + '">' + ACTION_ICON[ex.action] + ' ' + esc(ex.title) + '</button>';
        }).join('');
        $('dsP-proposals').innerHTML =
            '<div class="card"><div class="card-title">📝 ' + t('newProp') + '</div>' +
            '<div id="dsPropNotice"></div>' +
            (chips ? '<div class="ds-chips"><span class="ds-chips-label">' + t('examples') + ':</span>' + chips + '</div>' : '') +
            '<div class="ds-row">' +
            field('dsPAction', t('action'), '<select id="dsPAction" class="form-input form-input-sm">' +
                allowed.map(function (a) { return '<option value="' + a + '">' + ACTION_ICON[a] + ' ' + actionName(a) + '</option>'; }).join('') + '</select>') +
            field('dsPTitle', t('pTitle'), '<input id="dsPTitle" class="form-input form-input-sm" maxlength="200">', 'ds-wide') +
            '</div>' +
            '<div class="ds-row" id="dsPFields">' +
            '<div class="form-group ds-wide" id="dsPTargetWrap"><label class="form-label" for="dsPTarget">' + t('target') + '</label>' +
            '<div class="ds-inline"><input id="dsPTarget" class="form-input form-input-sm ds-mono" list="dsAddrList" placeholder="0x...">' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="fill-me" data-for="dsPTarget">' + t('me') + '</button></div></div>' +
            field('dsPTargetSel', t('targetSigner'), '<select id="dsPTargetSel" class="form-input form-input-sm ds-mono"></select>', 'ds-wide" id="dsPTargetSelWrap') +
            field('dsPAmount', '<span id="dsPAmountLabel"></span>', '<input id="dsPAmount" type="number" min="0" step="any" class="form-input form-input-sm">', '" id="dsPAmountWrap') +
            field('dsPM', t('newM'), '<select id="dsPM" class="form-input form-input-sm"></select>', '" id="dsPMWrap') +
            field('dsPQuorum', t('newQuorum'), '<input id="dsPQuorum" type="number" min="0" max="100" step="1" class="form-input form-input-sm">', '" id="dsPQuorumWrap') +
            field('dsPApproval', t('newApproval'), '<select id="dsPApproval" class="form-input form-input-sm">' + approvalOptions(i.approvalBps) + '</select>', '" id="dsPApprovalWrap') +
            field('dsPPeriod', t('newPeriod'), '<select id="dsPPeriod" class="form-input form-input-sm">' + periodOptions(i.votingPeriod) + '</select>', '" id="dsPPeriodWrap') +
            '</div>' +
            field('dsPDesc', '<span id="dsPDescLabel">' + t('pDesc') + '</span>', '<textarea id="dsPDesc" class="form-input form-textarea ds-textarea" rows="3" maxlength="2000"></textarea>') +
            '<datalist id="dsAddrList"></datalist>' +
            (i.model !== 1 ? '<p class="ds-help">⏱️ ' + t('snapshotNote') + '</p>' : '') +
            '<div id="dsPropErrors" class="ds-errors"></div>' +
            '<button type="button" class="btn btn-orange btn-full" data-act="propose" data-tx="1">📝 ' + t('submit') + '</button></div>' +
            '<div class="card"><div class="ds-list-head"><div class="card-title">🗳️ ' + t('list') + '</div><div class="ds-filter">' +
            ['all', 'open', 'done'].map(function (f) { return '<button type="button" class="ds-fbtn" data-act="filter" data-f="' + f + '">' + t(f === 'all' ? 'fAll' : f === 'open' ? 'fOpen' : 'fDone') + '</button>'; }).join('') +
            '</div></div><div id="dsPropList"></div><div id="dsPropMore"></div></div>';
        updatePropFields();
        // members
        var transferPart = i.transferable ?
            '<div id="dsMemBal" class="ds-help"></div><div class="ds-row">' +
            field('dsTTo', t('to'), '<input id="dsTTo" class="form-input form-input-sm ds-mono" list="dsAddrList" placeholder="0x...">', 'ds-wide') +
            field('dsTAmt', t('amount') + ' (' + sym + ')', '<input id="dsTAmt" type="number" min="0" step="any" class="form-input form-input-sm">', 'ds-narrow') + '</div>' +
            '<button type="button" class="btn btn-blue btn-full" data-act="transfer" data-tx="1">💸 ' + t('send') + '</button>' :
            '<p class="ds-muted">🔒 ' + t('nonTransferable') + '</p>';
        var delegatePart = i.oneMemberOneVote ? '<p class="ds-muted">🔒 ' + t('noDelegation') + '</p>' :
            '<p class="ds-help">' + t('delegateHelp') + '</p><div id="dsMemDel" class="ds-help"></div>' +
            '<div class="ds-inline"><input id="dsDTo" class="form-input form-input-sm ds-mono" list="dsAddrList" placeholder="0x...">' +
            '<button type="button" class="btn btn-sm btn-purple" data-act="delegate" data-tx="1">' + t('delegateBtn') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="undelegate" data-tx="1">' + t('undelegate') + '</button></div>';
        $('dsP-members').innerHTML =
            '<div class="ds-grid2">' +
            '<div class="card"><div class="card-title">💸 ' + t('transferTitle') + '</div>' + transferPart + '</div>' +
            (i.model !== 1 ? '<div class="card"><div class="card-title">🗳️ ' + t('delegateTitle') + '</div>' + delegatePart + '</div>' : '') +
            '</div>' +
            '<div class="card"><div class="card-title">👥 ' + t('holdersTitle') + '</div><div id="dsMemTable"></div></div>';
        // admin
        buildAdmin();
        // events
        $('dsP-events').innerHTML = '<div class="card"><div class="card-title">📜 ' + t('evTitle') + '</div><div id="dsEvList"></div></div>';
        showTab(S.tab);
    }
    function buildAdmin() {
        var i = S.info, el = $('dsP-admin'), sym = esc(i.tokenSymbol);
        if (!S.account || !same(S.account, i.admin)) {
            el.innerHTML = '<div class="card"><div class="card-title">🔑 ' + t('tab_admin').replace(/^\S+\s/, '') + '</div>' +
                '<p>' + t('adminOnly') + '</p><p>' + (i.admin === ZERO ? t('rNoFounder') : t('adminIs', { a: addrHtml(i.admin) })) + '</p>' +
                '<p class="ds-help">' + t('adminIntro') + '</p></div>';
            return;
        }
        var num = function (id, ph) { return '<input id="' + id + '" type="number" min="0" step="any" class="form-input form-input-sm"' + (ph ? ' placeholder="' + ph + '"' : '') + '>'; };
        var h = '<div class="info-box info-purple ds-mb">' + t('adminIntro') + '</div><div class="ds-grid2">' +
            '<div class="card"><div class="card-title">🪙 ' + t('mintTitle') + '</div><div class="ds-row">' +
            '<div class="form-group ds-wide"><label class="form-label" for="dsAMintTo">' + t('to') + '</label><div class="ds-inline">' +
            '<input id="dsAMintTo" class="form-input form-input-sm ds-mono" list="dsAddrList" placeholder="0x...">' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="fill-me" data-for="dsAMintTo">' + t('me') + '</button></div></div>' +
            field('dsAMintAmt', t('amount') + ' (' + sym + ')', num('dsAMintAmt'), 'ds-narrow') + '</div>' +
            '<button type="button" class="btn btn-purple btn-full" data-act="mint" data-tx="1">🪙 ' + t('mintBtn') + '</button></div>' +
            '<div class="card"><div class="card-title">🚪 ' + t('joinTitle') + '</div><div id="dsAJoinNow" class="ds-help"></div>' +
            '<div class="ds-inline">' + num('dsAJoinAmt', sym) +
            '<button type="button" class="btn btn-sm btn-green" data-act="join-set" data-tx="1">' + t('joinSet') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="join-close" data-tx="1">' + t('joinClose') + '</button></div>' +
            '<p class="ds-help">' + t('joinHelp') + '</p></div>' +
            '</div>' +
            '<div class="card"><div class="card-title">🎁 ' + t('airdropTitle') + '</div><p class="ds-help">' + t('airdropHelp') + '</p>' +
            '<textarea id="dsAAirList" class="form-input form-textarea ds-textarea ds-mono" rows="5" placeholder="' + esc(t('membersPh')) + '"></textarea>' +
            '<div class="ds-row ds-mt">' + field('dsAAirAmt', t('airdropDefault') + ' (' + sym + ')', num('dsAAirAmt'), 'ds-narrow') + '</div>' +
            '<div id="dsAAirErr" class="ds-errors"></div>' +
            '<button type="button" class="btn btn-purple btn-full" data-act="airdrop" data-tx="1">🎁 ' + t('airdropBtn') + '</button></div>';
        if (i.model !== 0) {
            h += '<div class="card"><div class="card-title">👔 ' + t('boardAdmin') + ' <span class="ds-pill" id="dsABoardMofN"></span></div>' +
                '<div id="dsABoardList"></div>' +
                '<div class="ds-row ds-mt">' +
                '<div class="form-group ds-wide"><label class="form-label" for="dsAAddSigner">' + t('addSigner') + '</label><div class="ds-inline">' +
                '<input id="dsAAddSigner" class="form-input form-input-sm ds-mono" list="dsAddrList" placeholder="0x...">' +
                '<button type="button" class="btn btn-sm btn-green" data-act="add-signer" data-tx="1">+ ' + t('addSigner') + '</button></div></div>' +
                '<div class="form-group ds-wide"><label class="form-label" for="dsARemoveSel">' + t('removeSigner') + '</label><div class="ds-inline">' +
                '<select id="dsARemoveSel" class="form-input form-input-sm ds-mono"></select>' +
                '<button type="button" class="btn btn-sm btn-red" data-act="remove-signer" data-tx="1">− ' + t('removeSigner') + '</button></div></div>' +
                '<div class="form-group"><label class="form-label" for="dsAMSel">' + t('boardThreshold') + '</label><div class="ds-inline">' +
                '<select id="dsAMSel" class="form-input form-input-sm"></select>' +
                '<button type="button" class="btn btn-sm btn-purple" data-act="set-m" data-tx="1">' + t('setM') + '</button></div></div>' +
                '</div></div>';
        }
        if (i.model !== 1) {
            h += '<div class="card"><div class="card-title">⚖️ ' + t('rulesTitle') + '</div><div id="dsARulesNow" class="ds-help"></div><div class="ds-row">' +
                field('dsAQuorum', t('quorum'), '<input id="dsAQuorum" type="number" min="0" max="100" step="1" class="form-input form-input-sm" value="' + (i.quorumBps / 100) + '">') +
                field('dsAApproval', t('approval'), '<select id="dsAApproval" class="form-input form-input-sm">' + approvalOptions(i.approvalBps) + '</select>') +
                field('dsAPeriod', t('period'), '<select id="dsAPeriod" class="form-input form-input-sm">' + periodOptions(i.votingPeriod) + '</select>') +
                field('dsAPT', t('pthreshold'), '<input id="dsAPT" type="number" min="0" step="any" class="form-input form-input-sm" value="' + esc(ethers.formatUnits(i.proposalThreshold, 18).replace(/\.0$/, '')) + '">') +
                '</div><button type="button" class="btn btn-blue btn-full" data-act="set-rules" data-tx="1">⚖️ ' + t('saveRules') + '</button></div>';
        }
        h += '<div class="card"><div class="card-title">📜 ' + t('charterTitle') + '</div>' +
            '<textarea id="dsACharter" class="form-input form-textarea ds-textarea" rows="4" maxlength="2000">' + esc(i.charter) + '</textarea>' +
            '<button type="button" class="btn btn-blue btn-full ds-mt" data-act="set-charter" data-tx="1">📜 ' + t('saveCharter') + '</button></div>' +
            '<div class="card ds-danger-card"><div class="card-title">🔓 ' + t('renounceTitle') + '</div><p class="ds-help">' + t('renounceHelp') + '</p>' +
            '<button type="button" class="btn btn-red" data-act="renounce" data-tx="1">🔓 ' + t('renounceBtn') + '</button></div>';
        el.innerHTML = h;
        var ap = $('dsAApproval'); if (ap) ap.value = String(i.approvalBps);
        var pe = $('dsAPeriod'); if (pe) pe.value = String(i.votingPeriod);
        val('dsAJoinAmt', i.joinAmount > 0n ? ethers.formatUnits(i.joinAmount, 18).replace(/\.0$/, '') : '');
        val('dsAAirAmt', '100');
    }

    // ------------------------------------------------------------------ dynamic rendering
    function renderDynamic() {
        renderWallet(); renderDaoBar(); renderTabs();
        if (S.tab === 'find') renderFindLists();
        if (S.daoAddr && S.info) {
            var key = [S.daoAddr, S.lang, S.account || '-', S.info.admin, S.info.model].join('|');
            if (key !== S.builtFor) {
                S.builtFor = key;
                buildDaoPanels();
                rememberDao(S.daoAddr, S.info.daoName, S.info.tokenSymbol, S.info.template, same(S.info.admin, S.account));
            }
            renderOverview(); renderProposals(); renderMembers(); renderAdmin(); renderEvents();
        } else if (S.daoAddr) {
            DAO_TABS.forEach(function (k) { setHtml($('dsP-' + k), '<div class="card"><p class="ds-empty"><span class="ds-spinner"></span> ' + t('loading') + '</p></div>'); });
        }
        tick();
    }
    function liveRules() {
        var i = S.info;
        return {
            model: i.model, member: i.oneMemberOneVote, transferable: i.transferable, quorumBps: i.quorumBps,
            approvalBps: i.approvalBps, period: i.votingPeriod, pt: i.proposalThreshold, n: i.signers.length,
            m: i.threshold, join: i.joinAmount, symbol: i.tokenSymbol, founder: i.admin === ZERO ? 'none' : 'live'
        };
    }
    function startCard() {
        var i = S.info, me = S.me || {};
        var connected = !!S.account, onChain = connected && S.chainId === CFG.chainId;
        var hasEth = S.ethBal != null && S.ethBal >= ethers.parseEther('0.001');
        var member = i.model === 1 ? isSignerAddr(S.account) : me.balance > 0n;
        var steps = [];
        steps.push([connected, t('qsConnect'), connected ? '' : '<button type="button" class="btn btn-sm btn-orange" data-act="connect">🦊 ' + t('connect') + '</button>']);
        steps.push([onChain, t('qsChain'), connected && !onChain ? '<button type="button" class="btn btn-sm btn-red" data-act="switch-net">' + t('switchNet') + '</button>' : '']);
        steps.push([hasEth, t('qsEth'), connected && !hasEth ? '<a class="btn btn-sm btn-ghost" href="' + esc(faucetUrl()) + '" target="_blank" rel="noopener">🚰 ' + t('faucet') + '</a>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="copy" data-val="' + S.account + '">⧉ ' + t('copyMine') + '</button>' : '']);
        if (i.model !== 1) {
            var joinBtn = i.joinAmount > 0n && !me.joined ?
                '<button type="button" class="btn btn-sm btn-green" data-act="join" data-tx="1">🙋 ' + t('joinBtn', { a: fmtUnits(i.joinAmount) + ' ' + esc(i.tokenSymbol) }) + '</button>' :
                '<span class="ds-help">' + t('qsAskFounder') + '</span>';
            steps.push([member, t('qsMember'), connected && !member ? joinBtn : '']);
        }
        var allDone = steps.every(function (s) { return s[0]; });
        if (allDone) return '';
        steps.push([false, i.model === 1 ? t('qsSign') : t('qsVote'), '<button type="button" class="btn btn-sm btn-ghost" data-act="tab" data-tab="proposals">' + t('tab_proposals') + ' →</button>']);
        return '<div class="card ds-start"><div class="card-title">🚀 ' + t('qsTitle') + '</div><ol class="ds-steps">' +
            steps.map(function (s) { return '<li class="' + (s[0] ? 'done' : '') + '"><span>' + (s[0] ? '✅' : '⬜') + ' ' + s[1] + '</span>' + (s[2] ? '<span class="ds-step-btn">' + s[2] + '</span>' : '') + '</li>'; }).join('') +
            '</ol></div>';
    }
    function renderOverview() {
        var i = S.info, me = S.me || {}, sym = esc(i.tokenSymbol);
        var tpl = findTpl(i.template), L = tpl ? (tpl[S.lang] || tpl.tr) : null;
        setHtml($('dsOvStart'), startCard());
        setHtml($('dsOvIdentity'), '<div class="card-title">🏛️ ' + t('identity') + '</div><dl class="ds-kv">' +
            '<dt>' + t('daoName') + '</dt><dd><strong>' + esc(i.daoName) + '</strong></dd>' +
            '<dt>' + t('template') + '</dt><dd>' + (L ? tpl.icon + ' ' + esc(L.title) : esc(i.template || '-')) + '</dd>' +
            '<dt>' + t('model') + '</dt><dd>' + modelName(i.model) + '</dd>' +
            '<dt>' + t('founder') + '</dt><dd>' + (i.admin === ZERO ? t('rNoFounder') : addrHtml(i.admin)) + '</dd>' +
            '<dt>' + t('daoAddr') + '</dt><dd>' + addrHtml(S.daoAddr, true) + '</dd>' +
            '<dt>' + t('createdAt') + '</dt><dd>#' + fmtInt(i.createdAtBlock) + '</dd></dl>' +
            '<div class="ds-subtitle">📜 ' + t('charter') + '</div>' +
            '<div class="ds-charter">' + (i.charter ? esc(i.charter) : '<span class="ds-muted">' + t('charterNone') + '</span>') + '</div>');
        var metrics = '';
        if (i.model !== 1) {
            metrics += metric(t('mQuorum'), pctFmt(i.quorumBps), 'blue') + metric(t('mApproval'), approvalShort(i.approvalBps), 'green') +
                metric(t('mPeriod'), fmtDur(i.votingPeriod), 'orange') + metric(t('mPT'), fmtUnits(i.proposalThreshold) + ' ' + sym, 'purple');
        }
        if (i.model !== 0) metrics += metric(t('mSigners'), i.threshold + ' / ' + i.signers.length, 'pink');
        metrics += metric(t('mJoin'), i.joinAmount > 0n ? fmtUnits(i.joinAmount) + ' ' + sym : t('mJoinOff'), 'cyan');
        setHtml($('dsOvRules'), '<div class="card-title">⚖️ ' + t('rules') + '</div><div class="te-metrics ds-metrics">' + metrics + '</div>' +
            '<ul class="ds-rules">' + rulesSentences(liveRules()).map(li).join('') + '</ul>');
        setHtml($('dsOvTreasury'), '<div class="card-title">🏦 ' + t('treasuryTitle') + '</div><div class="te-metrics ds-metrics">' +
            metric('ETH', fmtUnits(i.treasuryEth, 6) + ' ETH', 'gold') + metric(t('tokenTitle'), fmtUnits(i.treasuryTokens) + ' ' + sym, 'cyan') + '</div>');
        setHtml($('dsOvToken'), '<div class="card-title">🪙 ' + t('tokenTitle') + '</div><dl class="ds-kv">' +
            '<dt>' + t('tokenName') + '</dt><dd>' + esc(i.tokenName) + ' (' + sym + ')</dd>' +
            '<dt>' + t('tokenAddr') + '</dt><dd>' + addrHtml(S.daoAddr, true) + '</dd>' +
            '<dt>' + t('supply') + '</dt><dd>' + fmtUnits(i.totalSupply) + ' ' + sym + '</dd>' +
            '<dt>' + t('holders') + '</dt><dd>' + fmtInt(i.holderCount) + '</dd>' +
            '<dt>' + t('decimals') + '</dt><dd>18</dd></dl>' +
            '<p class="ds-help">' + t('tokenSame') + '</p>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="watch-asset">🦊 ' + t('addToken') + '</button>');
        var mh = '<div class="card-title">🙋 ' + t('meTitle') + '</div>';
        if (!S.account) {
            mh += '<p class="ds-muted">' + t('connectFirst') + '</p><button type="button" class="btn btn-sm btn-orange" data-act="connect">🦊 ' + t('connect') + '</button>';
        } else {
            var votesTxt = i.oneMemberOneVote ? (me.balance > 0n ? '1' : '0') : fmtUnits(me.votes) + ' ' + sym;
            mh += '<dl class="ds-kv">' +
                '<dt>' + t('myBalance') + '</dt><dd><strong>' + fmtUnits(me.balance) + ' ' + sym + '</strong></dd>' +
                (i.model !== 1 ? '<dt>' + t('myVotes') + '</dt><dd>' + votesTxt + '</dd>' : '') +
                (!i.oneMemberOneVote && i.model !== 1 ? '<dt>' + t('myDelegate') + '</dt><dd>' + (same(me.delegate, S.account) ? t('self') : addrHtml(me.delegate)) + '</dd>' : '') +
                '<dt>' + t('canProposeQ') + '</dt><dd>' + (me.canPropose ? '✅ ' + t('yes') : '❌ ' + t('no')) + '</dd>' +
                (i.model !== 0 ? '<dt>' + t('amSigner') + '</dt><dd>' + (isSignerAddr(S.account) ? '✅ ' + t('yes') : t('no')) + '</dd>' : '') +
                '<dt>' + t('amAdmin') + '</dt><dd>' + (same(i.admin, S.account) ? '✅ ' + t('yes') : t('no')) + '</dd></dl>';
            // Open membership is for newcomers; an existing holder is not invited to claim again.
            if (i.joinAmount > 0n && me.joined) mh += '<p class="ds-ok">✅ ' + t('joined') + '</p>';
            else if (i.joinAmount > 0n && me.balance === 0n) {
                mh += '<button type="button" class="btn btn-green btn-full ds-mt" data-act="join" data-tx="1">🙋 ' + t('joinBtn', { a: fmtUnits(i.joinAmount) + ' ' + sym }) + '</button>';
            }
        }
        setHtml($('dsOvMe'), mh);
        if ($('dsOvBoard')) {
            setHtml($('dsOvBoard'), '<div class="card-title">👔 ' + t('boardTitle') + ' <span class="ds-pill">' + t('mOfN', { m: i.threshold, n: i.signers.length }) + '</span></div>' +
                '<ul class="ds-list">' + i.signers.map(function (s) { return '<li>' + addrHtml(s) + '</li>'; }).join('') + '</ul>' +
                '<p class="ds-help">' + t('boardHelp') + '</p>');
        }
    }
    function addrOptions() {
        var seen = {}, out = [];
        function add(a) { if (a && a !== ZERO && !seen[a.toLowerCase()]) { seen[a.toLowerCase()] = true; out.push(a); } }
        add(S.account);
        if (S.info) S.info.signers.forEach(add);
        S.holders.forEach(function (h) { add(h.addr); });
        return out;
    }
    function updatePropFields() {
        var sel = $('dsPAction');
        if (!sel || !S.info) return;
        var a = parseInt(sel.value, 10), sym = esc(S.info.tokenSymbol);
        function show(id, on) { var el = $(id); if (el) el.hidden = !on; }
        show('dsPTargetWrap', [1, 2, 3, 4].indexOf(a) >= 0);
        show('dsPTargetSelWrap', a === 5);
        show('dsPAmountWrap', [1, 2, 3, 10].indexOf(a) >= 0);
        show('dsPMWrap', a === 6);
        show('dsPQuorumWrap', a === 7);
        show('dsPApprovalWrap', a === 8);
        show('dsPPeriodWrap', a === 9);
        var lab = $('dsPAmountLabel');
        if (lab) lab.innerHTML = a === 1 ? t('amountEth') : a === 10 ? t('newPT', { s: sym }) : t('amountTok', { s: sym });
        var dl = $('dsPDescLabel');
        if (dl) dl.textContent = a === 11 ? t('pDescCharter') : t('pDesc');
    }
    function renderProposals() {
        var i = S.info;
        if (!$('dsPropList')) return;
        var notice = '';
        if (!S.account) notice = t('cannotPropose', { r: t('cpConnect') });
        else if (S.me && !S.me.canPropose) {
            notice = t('cannotPropose', { r: i.model === 1 ? t('cpBoard') : t('cpTokens', { n: fmtUnits(i.proposalThreshold > 0n ? i.proposalThreshold : ethers.parseUnits('1', 18)), s: esc(i.tokenSymbol) }) });
        }
        setHtml($('dsPropNotice'), notice ? '<div class="info-box info-orange ds-mb">' + notice + '</div>' : '');
        var n = i.signers.length, mPairs = [];
        for (var k = 1; k <= n; k++) mPairs.push([k, t('mOfN', { m: k, n: n })]);
        syncSelect($('dsPM'), mPairs);
        syncSelect($('dsPTargetSel'), i.signers.map(function (s) { return [s, short(s) + (same(s, S.account) ? ' (' + t('you') + ')' : '')]; }));
        setHtml($('dsAddrList'), addrOptions().map(function (a) { return '<option value="' + a + '"></option>'; }).join(''));
        var list = S.props.filter(function (p) { return S.filter === 'all' || (S.filter === 'open' ? isOpen(p) : !isOpen(p)); });
        setHtml($('dsPropList'), list.length ? list.map(propCard).join('') : '<p class="ds-empty">' + t(S.props.length ? 'noneFilter' : 'none') + '</p>');
        setHtml($('dsPropMore'), S.propFromLoaded > 1 ? '<button type="button" class="btn btn-sm btn-ghost" data-act="older">' + t('older') + '</button>' : '');
        S.root.querySelectorAll('#dsP-proposals .ds-fbtn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-f') === S.filter); });
    }
    function actionDetail(p) {
        var i = S.info, sym = esc(i.tokenSymbol);
        switch (p.action) {
            case 0: return t('d0');
            case 1: return t('d1', { amt: fmtUnits(p.value, 6), to: addrHtml(p.target) });
            case 2: return t('d2', { amt: fmtUnits(p.value), s: sym, to: addrHtml(p.target) });
            case 3: return t('d3', { amt: fmtUnits(p.value), s: sym, to: addrHtml(p.target) });
            case 4: return t('d4', { to: addrHtml(p.target) });
            case 5: return t('d5', { to: addrHtml(p.target) });
            case 6: return t('d6', { m: String(p.value), n: i.signers.length });
            case 7: return t('d7', { v: pctFmt(Number(p.value)) });
            case 8: return t('d8', { v: approvalLabel(Number(p.value)) });
            case 9: return t('d9', { v: fmtDur(Number(p.value)) });
            case 10: return t('d10', { amt: fmtUnits(p.value), s: sym });
            case 11: return t('d11');
        }
        return '';
    }
    function voteName(v) { return v === 2 ? t('for') : v === 1 ? t('against') : t('abstain'); }
    function propCard(p) {
        var i = S.info, now = chainNow();
        var votingOpen = i.model !== 1 && !p.executed && !p.canceled && now < p.deadline;
        var st = p.state, stText;
        if (st === 0) stText = t('st0');
        else if (st === 1) stText = t('st1');
        else if (st === 2) {
            if (i.model === 0) stText = votingOpen ? t('st2early') : t('st2c');
            else if (p.signatures >= i.threshold) stText = t('st2ready');
            else stText = t(i.model === 1 ? 'st2b' : 'st2h', { s: p.signatures, m: i.threshold });
        } else if (st === 3) stText = t('st3');
        else stText = t('st4');
        var h = '<div class="ds-prop ds-prop-s' + st + '">' +
            '<div class="ds-prop-head"><div><div class="ds-prop-title">#' + p.id + ' · ' + esc(p.title) + '</div>' +
            '<div class="ds-prop-meta">' + ACTION_ICON[p.action] + ' ' + actionName(p.action) + ' · ' + t('proposer') + ': ' + addrHtml(p.proposer) + '</div></div>' +
            '<span class="ds-state s' + st + '">' + stText + '</span></div>';
        h += '<div class="ds-prop-action">' + actionDetail(p) + '</div>';
        if (p.description) h += '<div class="ds-prop-desc">' + esc(p.description) + '</div>';
        if (i.model !== 1) h += voteBlock(p, votingOpen);
        if (i.model !== 0) h += sigBlock(p);
        if (!p.executed && !p.canceled && st !== 1) {
            if (p.action === 1 && i.treasuryEth < p.value) h += '<div class="ds-warn">⚠️ ' + t('treasuryLow') + '</div>';
            if (p.action === 3 && i.treasuryTokens < p.value) h += '<div class="ds-warn">⚠️ ' + t('treasuryTokLow') + '</div>';
        }
        h += actionsBlock(p, votingOpen);
        return h + '</div>';
    }
    function voteBlock(p, open) {
        var i = S.info, vt = p.votable;
        var cast = p.forVotes + p.againstVotes + p.abstainVotes;
        function w(x) { return vt > 0n ? Number(x * 10000n / vt) / 100 : 0; }
        var partBps = ratioBps(cast, vt);
        var supBps = ratioBps(p.forVotes, p.forVotes + p.againstVotes);
        var h = '<div class="ds-vote"><div class="ds-bars">' +
            '<div class="f" style="width:' + w(p.forVotes) + '%"></div><div class="a" style="width:' + w(p.againstVotes) + '%"></div>' +
            '<div class="x" style="width:' + w(p.abstainVotes) + '%"></div>' +
            '<div class="ds-qmark" style="left:' + Math.min(100, p.quorumBps / 100) + '%" title="' + t('quorumMark') + ' ' + pctFmt(p.quorumBps) + '"></div></div>' +
            '<div class="ds-vote-legend">' +
            '<span class="c-for">👍 ' + t('for') + ': <strong>' + fmtVotes(p.forVotes) + '</strong></span>' +
            '<span class="c-against">👎 ' + t('against') + ': <strong>' + fmtVotes(p.againstVotes) + '</strong></span>' +
            '<span class="c-abs">🤷 ' + t('abstain') + ': <strong>' + fmtVotes(p.abstainVotes) + '</strong></span>' +
            '<span>' + t('participation') + ': <strong>' + pctFmt(partBps) + '</strong> / ' + pctFmt(p.quorumBps) + '</span>' +
            '<span>' + t('support') + ': <strong>' + pctFmt(supBps) + '</strong> / ' + approvalShort(p.approvalBps) + '</span>' +
            '<span class="ds-muted">' + t(i.oneMemberOneVote ? 'votableMem' : 'votableTok', { n: fmtVotes(vt) }) + '</span>' +
            (open ? '<span class="ds-countdown" data-deadline="' + p.deadline + '"></span>' : '') +
            '</div>';
        if (p.state === 1) h += '<div class="ds-help">' + (partBps < p.quorumBps ? t('failQuorum', { p: pctFmt(partBps), q: pctFmt(p.quorumBps) }) : t('failSupport')) + '</div>';
        if (S.account) {
            if (p.viewerVote > 0) h += '<div class="ds-myvote">🗳️ ' + t('yourVote', { v: voteName(p.viewerVote) }) + '</div>';
            else if (open && p.viewerWeight === 0n) h += '<div class="ds-help">' + t('noWeight') + '</div>';
        }
        return h + '</div>';
    }
    function sigBlock(p) {
        var i = S.info, set = S.sigs[p.id];
        var chips = i.signers.map(function (s) {
            var on = set ? !!set[s.toLowerCase()] : (same(s, S.account) && p.viewerSigned);
            return '<span class="ds-sig' + (on ? ' on' : '') + '" title="' + s + '">' + (on ? '✓ ' : '') + short(s) + (same(s, S.account) ? ' (' + t('you') + ')' : '') + '</span>';
        }).join('');
        var label = p.executed || p.canceled ? t('signaturesDone', { s: p.signatures }) : t('signatures', { s: p.signatures, m: i.threshold });
        return '<div class="ds-sigs"><span class="ds-sigs-label">✍️ ' + label + '</span>' + chips + '</div>';
    }
    function actionsBlock(p, open) {
        var i = S.info, b = [];
        if (open && S.account && p.viewerVote === 0 && p.viewerWeight > 0n) {
            var g = ' data-deadline="' + p.deadline + '"';
            b.push('<button type="button" class="btn btn-sm btn-green" data-act="vote" data-id="' + p.id + '" data-v="1" data-tx="1"' + g + '>👍 ' + t('for') + '</button>');
            b.push('<button type="button" class="btn btn-sm btn-red" data-act="vote" data-id="' + p.id + '" data-v="0" data-tx="1"' + g + '>👎 ' + t('against') + '</button>');
            b.push('<button type="button" class="btn btn-sm btn-ghost" data-act="vote" data-id="' + p.id + '" data-v="2" data-tx="1"' + g + '>🤷 ' + t('abstain') + '</button>');
        }
        if (i.model !== 0 && S.account && isSignerAddr(S.account) && !p.executed && !p.canceled && p.state !== 1) {
            if (p.viewerSigned) b.push('<button type="button" class="btn btn-sm btn-ghost" data-act="unsign" data-id="' + p.id + '" data-tx="1">↩️ ' + t('unsign') + '</button>');
            else b.push('<button type="button" class="btn btn-sm btn-purple" data-act="sign" data-id="' + p.id + '" data-tx="1">✍️ ' + t('sign') + '</button>');
        }
        if (p.state === 2 && (i.model === 0 || p.signatures >= i.threshold)) {
            b.push('<button type="button" class="btn btn-sm btn-orange" data-act="execute" data-id="' + p.id + '" data-tx="1">⚡ ' + t('execute') + '</button>');
        }
        if (!p.executed && !p.canceled && S.account && (same(S.account, p.proposer) || same(S.account, i.admin))) {
            var mine = same(S.account, p.proposer);
            b.push('<button type="button" class="btn btn-sm btn-ghost ds-danger-text" data-act="cancel" data-id="' + p.id + '" data-tx="1">' + (mine ? '🗑️ ' + t('cancel') : '🛑 ' + t('veto')) + '</button>');
        }
        return b.length ? '<div class="ds-actions">' + b.join('') + '</div>' : '';
    }
    function renderMembers() {
        var i = S.info, me = S.me || {}, sym = esc(i.tokenSymbol);
        if (!$('dsMemTable')) return;
        setHtml($('dsMemBal'), S.account ? t('myBal', { a: '<strong>' + fmtUnits(me.balance) + ' ' + sym + '</strong>' }) : t('connectFirst'));
        if ($('dsMemDel')) {
            var dh = '';
            if (S.account) {
                dh = t('delegateNow', { a: same(me.delegate, S.account) ? t('self') : addrHtml(me.delegate) });
                if (!(me.balance > 0n)) dh += '<br>⚠️ ' + t('delegateNeedTokens');
            }
            setHtml($('dsMemDel'), dh);
        }
        var supply = i.totalSupply;
        var rows = S.holders.slice().sort(function (a, b) { return a.balance > b.balance ? -1 : a.balance < b.balance ? 1 : 0; });
        var body = rows.map(function (r) {
            var votes = i.oneMemberOneVote ? (r.balance > 0n ? '1' : '0') : fmtUnits(r.votes);
            var del = i.oneMemberOneVote || same(r.delegate, r.addr) ? '<span class="ds-muted">' + t('self') + '</span>' : '→ ' + addrHtml(r.delegate);
            return '<tr><td>' + addrHtml(r.addr) + '</td><td class="r">' + fmtUnits(r.balance) + '</td><td class="r">' + pctFmt(ratioBps(r.balance, supply)) + '</td>' +
                (i.model !== 1 ? '<td class="r"><strong>' + votes + '</strong></td><td>' + del + '</td>' : '') + '</tr>';
        });
        S.extraVoters.forEach(function (r) {
            body.push('<tr><td>' + addrHtml(r.addr) + '</td><td class="r">0</td><td class="r">' + pctFmt(0) + '</td>' +
                (i.model !== 1 ? '<td class="r"><strong>' + fmtUnits(r.votes) + '</strong> <span class="ds-muted">(' + t('delegatedIn') + ')</span></td><td><span class="ds-muted">' + t('self') + '</span></td>' : '') + '</tr>');
        });
        if (i.treasuryTokens > 0n) {
            body.push('<tr class="ds-treasury-row"><td>' + addrHtml(S.daoAddr) + '</td><td class="r">' + fmtUnits(i.treasuryTokens) + '</td><td class="r">' + pctFmt(ratioBps(i.treasuryTokens, supply)) + '</td>' +
                (i.model !== 1 ? '<td class="r ds-muted">' + t('treasuryRow') + '</td><td></td>' : '') + '</tr>');
        }
        var head = '<tr><th>' + t('colAddr') + '</th><th class="r">' + t('colBal') + ' (' + sym + ')</th><th class="r">' + t('colShare') + '</th>' +
            (i.model !== 1 ? '<th class="r">' + t('colVotes') + '</th><th>' + t('colDelegate') + '</th>' : '') + '</tr>';
        setHtml($('dsMemTable'), body.length ?
            '<div class="table-wrap"><table class="ds-table"><thead>' + head + '</thead><tbody>' + body.join('') + '</tbody></table></div>' +
            (i.holderCount > S.holders.length ? '<p class="ds-help">' + t('firstN', { n: S.holders.length }) + '</p>' : '') :
            '<p class="ds-empty">' + t('noHolders') + '</p>');
    }
    function renderAdmin() {
        var i = S.info;
        if (!S.account || !same(S.account, i.admin)) return;
        var sym = esc(i.tokenSymbol);
        setHtml($('dsAJoinNow'), i.joinAmount > 0n ? t('joinNowOpen', { a: fmtUnits(i.joinAmount), s: sym }) : t('joinNowClosed'));
        if ($('dsABoardList')) {
            setHtml($('dsABoardList'), '<ul class="ds-list">' + i.signers.map(function (s) { return '<li>' + addrHtml(s) + '</li>'; }).join('') + '</ul>');
            $('dsABoardMofN').textContent = t('mOfN', { m: i.threshold, n: i.signers.length });
            syncSelect($('dsARemoveSel'), i.signers.map(function (s) { return [s, short(s) + (same(s, S.account) ? ' (' + t('you') + ')' : '')]; }));
            var pairs = [];
            for (var k = 1; k <= i.signers.length; k++) pairs.push([k, t('mOfN', { m: k, n: i.signers.length })]);
            var msel = $('dsAMSel'), fresh = msel && !msel._dsLast;
            syncSelect(msel, pairs);
            if (fresh && msel) msel.value = String(i.threshold);
        }
        if ($('dsARulesNow')) {
            setHtml($('dsARulesNow'), t('rulesNow', { q: pctFmt(i.quorumBps), a: approvalShort(i.approvalBps), p: fmtDur(i.votingPeriod), t: fmtUnits(i.proposalThreshold) + ' ' + sym }));
        }
    }
    function evText(e) {
        var a = e.args, sym = S.info ? esc(S.info.tokenSymbol) : '';
        switch (e.name) {
            case 'DAOCreated': return t('evDAOCreated', { n: '<strong>' + esc(a.daoName) + '</strong>' });
            case 'Transfer':
                if (a.from === ZERO) return t('evMint', { a: fmtUnits(a.value), s: sym, to: addrHtml(a.to) });
                return t('evTransfer', { from: addrHtml(a.from), to: addrHtml(a.to), a: fmtUnits(a.value), s: sym });
            case 'Approval': return t('evApproval', { o: addrHtml(a.owner), sp: addrHtml(a.spender) });
            case 'DelegateChanged': return t('evDelegate', { a: addrHtml(a.delegator), to: addrHtml(a.toDelegate) });
            case 'ProposalCreated': return t('evProposal', { id: String(a.id), t: '<strong>' + esc(a.title) + '</strong>' });
            case 'VoteCast': return t('evVote', { a: addrHtml(a.voter), id: String(a.id), v: voteName(Number(a.support) + 1), w: fmtVotes(a.weight) });
            case 'Signed': return t('evSigned', { a: addrHtml(a.signer), id: String(a.id) });
            case 'Unsigned': return t('evUnsigned', { a: addrHtml(a.signer), id: String(a.id) });
            case 'ProposalExecuted': return t('evExecuted', { id: String(a.id) });
            case 'ProposalCanceled': return t('evCanceled', { id: String(a.id), a: addrHtml(a.by) });
            case 'SignerAdded': return t('evSignerAdded', { a: addrHtml(a.signer) });
            case 'SignerRemoved': return t('evSignerRemoved', { a: addrHtml(a.signer) });
            case 'ThresholdChanged': return t('evThreshold', { m: String(a.threshold) });
            case 'RulesChanged': return t('evRules', { q: pctFmt(Number(a.quorumBps)), a: approvalShort(Number(a.approvalBps)), p: fmtDur(Number(a.votingPeriod)), t: fmtUnits(a.proposalThreshold) + ' ' + sym });
            case 'CharterChanged': return t('evCharter');
            case 'AdminRenounced': return t('evRenounced', { a: addrHtml(a.previousAdmin) });
            case 'Deposit': return t('evDeposit', { a: fmtUnits(a.amount, 6), from: addrHtml(a.from) });
            case 'Joined': return t('evJoined', { a: addrHtml(a.member), n: fmtUnits(a.amount), s: sym });
            case 'JoinAmountChanged': return t('evJoinAmount', { n: Number(a.amount) === 0 ? t('mJoinOff') : fmtUnits(a.amount) + ' ' + sym });
        }
        return esc(e.name);
    }
    function renderEvents() {
        if (!$('dsEvList')) return;
        var list = S.events.slice(-150).reverse();
        setHtml($('dsEvList'), list.length ? '<div class="ds-events">' + list.map(function (e) {
            return '<div class="ds-ev"><span class="ds-ev-icon">' + (EV_ICON[e.name] || '•') + '</span><span class="ds-ev-text">' + evText(e) + '</span>' +
                '<span class="ds-ev-meta">#' + fmtInt(e.block) + ' ' + txLink(e.tx) + '</span></div>';
        }).join('') + '</div>' : '<p class="ds-empty">' + t('evNone') + '</p>');
    }
    function tick() {
        if (!S.root) return;
        var now = chainNow(), refreshSoon = false;
        S.root.querySelectorAll('[data-deadline]').forEach(function (el) {
            var left = Number(el.getAttribute('data-deadline')) - now;
            if (el.tagName === 'BUTTON') el.disabled = left <= VOTE_GUARD;
            else el.textContent = left > 0 ? '⏳ ' + t('left', { t: fmtClock(left) }) : '⌛ ' + t('ended');
            if (left <= 0 && left > -2) refreshSoon = true;
        });
        if (refreshSoon) setTimeout(function () { refresh(true); }, 3000);
    }

    // ------------------------------------------------------------------ actions
    function readAddr(id) {
        var a = normAddr($(id) && $(id).value);
        if (!a) { toast(t('badAddr')); return null; }
        return a;
    }
    function readAmt(id, allowZero) {
        var v = parseAmt($(id) && $(id).value, allowZero);
        if (v == null) { toast(t('errAmount', { a: esc(($(id) && $(id).value) || '') })); return null; }
        return v;
    }
    function applyExample(k) {
        var i = S.info, tpl = findTpl(i.template), L = tpl ? (tpl[S.lang] || tpl.tr) : null;
        var ex = L && L.examples ? L.examples[k] : null;
        if (!ex) return;
        val('dsPAction', ex.action);
        val('dsPTitle', ex.title);
        val('dsPDesc', ex.desc);
        val('dsPTarget', ex.target === 'me' && S.account ? S.account : '');
        var v = ex.value;
        if ([1, 2, 3, 10].indexOf(ex.action) >= 0) val('dsPAmount', v);
        if (ex.action === 6 && v) { var n = Math.min(Number(v), i.signers.length) || 1; val('dsPM', n); }
        if (ex.action === 7 && v !== '') val('dsPQuorum', v);
        if (ex.action === 8 && v) {
            var pct = Number(v), bps = pct >= 100 ? 10000 : pct >= 75 ? 7500 : pct >= 66 ? 6666 : Math.round(pct * 100);
            ensureOption($('dsPApproval'), bps, approvalLabel(bps));
            val('dsPApproval', bps);
        }
        if (ex.action === 9 && v) { ensureOption($('dsPPeriod'), v, fmtDur(v)); val('dsPPeriod', v); }
        updatePropFields();
        var tgt = $('dsPTarget');
        if (tgt && !tgt.value && [1, 2, 3, 4].indexOf(ex.action) >= 0) tgt.focus();
    }
    async function submitProposal() {
        var i = S.info, a = parseInt($('dsPAction').value, 10);
        var title = $('dsPTitle').value.trim(), desc = $('dsPDesc').value.trim();
        var target = ZERO, value = 0n, errs = [];
        if (bytesLen(title) < 1 || bytesLen(title) > 200) errs.push(t('errTitle'));
        if (bytesLen(desc) > 2000) errs.push(t('errDesc'));
        if ([1, 2, 3, 4].indexOf(a) >= 0) {
            target = normAddr($('dsPTarget').value);
            if (!target) { errs.push(t('badAddr')); target = ZERO; }
        }
        if (a === 5) { target = normAddr($('dsPTargetSel').value) || ZERO; if (target === ZERO) errs.push(t('badAddr')); }
        if ([1, 2, 3].indexOf(a) >= 0) {
            value = parseAmt($('dsPAmount').value, false);
            if (value == null) { errs.push(t('errAmount', { a: esc($('dsPAmount').value) })); value = 0n; }
        }
        if (a === 10) {
            value = parseAmt($('dsPAmount').value, true);
            if (value == null) { errs.push(t('errAmount', { a: esc($('dsPAmount').value) })); value = 0n; }
        }
        if (a === 6) value = BigInt(parseInt($('dsPM').value, 10) || 0);
        if (a === 7) {
            var qs = $('dsPQuorum').value, q = Number(qs);
            if (qs === '' || !(q >= 0 && q <= 100)) errs.push(t('errQuorum'));
            else value = BigInt(Math.round(q * 100));
        }
        if (a === 8) value = BigInt(parseInt($('dsPApproval').value, 10));
        if (a === 9) value = BigInt(parseInt($('dsPPeriod').value, 10));
        if (a === 11 && !desc) errs.push(t('errCharterEmpty'));
        setHtml($('dsPropErrors'), errs.length ? '<ul>' + errs.map(li).join('') + '</ul>' : '');
        if (errs.length) return;
        var rc = await daoTx(t('proposeLabel'), 'propose', [a, target, value, title, desc]);
        if (rc) { val('dsPTitle', ''); val('dsPDesc', ''); val('dsPAmount', ''); val('dsPTarget', ''); S.filter = 'all'; renderProposals(); }
        void i;
    }
    async function doAirdrop() {
        var errs = [];
        var def = parseAmt($('dsAAirAmt').value, false);
        var lst = parseAddressList($('dsAAirList').value, def, errs);
        setHtml($('dsAAirErr'), errs.length ? '<ul>' + errs.map(li).join('') + '</ul>' : '');
        if (errs.length) return;
        if (!lst.addrs.length) { toast(t('airdropEmpty')); return; }
        var chunks = Math.ceil(lst.addrs.length / AIRDROP_CHUNK);
        for (var c = 0; c < chunks; c++) {
            var from = c * AIRDROP_CHUNK, to = from + AIRDROP_CHUNK;
            var rc = await daoTx(t('airdropLabel', { i: c + 1, n: chunks }), 'mintBatch', [lst.addrs.slice(from, to), lst.amounts.slice(from, to)]);
            if (!rc) return;
        }
        val('dsAAirList', '');
    }
    async function onAction(act, el) {
        var id = Number(el.getAttribute('data-id'));
        var i = S.info;
        switch (act) {
            case 'connect': return connect(false);
            case 'switch-net': return switchChain();
            case 'lang': return setLang(S.lang === 'tr' ? 'en' : 'tr');
            case 'tab': return showTab(el.getAttribute('data-tab'));
            case 'copy': return copyText(el.getAttribute('data-val'));
            case 'share': return copyText(shareUrl(), t('shareCopied'));
            case 'watch-asset': return watchAsset();
            case 'close-dao': return closeDao();
            case 'tx-close': S.tx = null; return renderTx();
            case 'tpl': return applyTemplate(el.getAttribute('data-key'));
            case 'board-add': return addBoardRow('');
            case 'board-me':
                if (!S.account && !(await connect(false))) return;
                putInBoard(S.account); updateMSelect(); return renderCreateSummary();
            case 'board-accounts': return addBoardAccounts();
            case 'board-del':
                el.closest('.ds-board-row').remove();
                S.root.querySelectorAll('#dsCBoardRows .ds-board-n').forEach(function (s, k) { s.textContent = k + 1; });
                $('dsCBoardRows')._dsLast = null;
                updateMSelect(); return renderCreateSummary();
            case 'deploy': return deploy();
            case 'open': return openDao(el.getAttribute('data-val') || ($('dsFindAddr') && $('dsFindAddr').value));
            case 'forget': return forgetDao(el.getAttribute('data-val'));
            case 'scan': return scanChain();
            case 'fill-me':
                if (!S.account && !(await connect(false))) return;
                return val(el.getAttribute('data-for'), S.account);
            case 'chip': return applyExample(Number(el.getAttribute('data-i')));
            case 'filter': S.filter = el.getAttribute('data-f'); return renderProposals();
            case 'older': S.propFrom = Math.max(1, (S.propFromLoaded || 1) - PROP_SHOW); return refresh(true);
            case 'propose': return submitProposal();
            case 'vote': {
                var v = Number(el.getAttribute('data-v'));
                return daoTx(t('voteLabel', { id: id, v: voteName(v + 1) }), 'castVote', [id, v]);
            }
            case 'sign': return daoTx(t('signLabel', { id: id }), 'sign', [id]);
            case 'unsign': return daoTx(t('unsignLabel', { id: id }), 'unsign', [id]);
            case 'execute': return daoTx(t('executeLabel', { id: id }), 'execute', [id]);
            case 'cancel':
                if (!window.confirm(t('confirmCancel', { id: id }))) return;
                return daoTx(t('cancelLabel', { id: id }), 'cancel', [id]);
            case 'deposit': {
                var dv = readAmt('dsDepAmt', false);
                if (dv == null) return;
                var rc = await sendTx(t('depositLabel'), { to: S.daoAddr, data: '0x', value: dv });
                if (rc) val('dsDepAmt', '');
                return;
            }
            case 'join': return daoTx(t('joinLabel'), 'join', []);
            case 'transfer': {
                var to = readAddr('dsTTo'), amt = to && readAmt('dsTAmt', false);
                if (!to || amt == null) return;
                var r1 = await daoTx(t('sendLabel'), 'transfer', [to, amt]);
                if (r1) { val('dsTAmt', ''); }
                return;
            }
            case 'delegate': {
                var d = readAddr('dsDTo');
                if (!d) return;
                return daoTx(t('delegateLabel'), 'delegate', [d]);
            }
            case 'undelegate':
                if (!S.account && !(await connect(false))) return;
                return daoTx(t('delegateLabel'), 'delegate', [S.account]);
            case 'mint': {
                var mt = readAddr('dsAMintTo'), ma = mt && readAmt('dsAMintAmt', false);
                if (!mt || ma == null) return;
                var r2 = await daoTx(t('mintLabel'), 'mint', [mt, ma]);
                if (r2) val('dsAMintAmt', '');
                return;
            }
            case 'airdrop': return doAirdrop();
            case 'join-set': {
                var ja = readAmt('dsAJoinAmt', false);
                if (ja == null) return;
                return daoTx(t('joinSetLabel'), 'setJoinAmount', [ja]);
            }
            case 'join-close': return daoTx(t('joinSetLabel'), 'setJoinAmount', [0n]);
            case 'add-signer': {
                var sa = readAddr('dsAAddSigner');
                if (!sa) return;
                var r3 = await daoTx(t('signerAddLabel'), 'addSigner', [sa]);
                if (r3) val('dsAAddSigner', '');
                return;
            }
            case 'remove-signer': {
                var sr = normAddr($('dsARemoveSel').value);
                if (!sr) return;
                return daoTx(t('signerRemoveLabel'), 'removeSigner', [sr]);
            }
            case 'set-m': return daoTx(t('thresholdLabel'), 'setThreshold', [parseInt($('dsAMSel').value, 10)]);
            case 'set-rules': {
                var qs = $('dsAQuorum').value, q = Number(qs);
                if (qs === '' || !(q >= 0 && q <= 100)) { toast(t('errQuorum')); return; }
                var pt = readAmt('dsAPT', true);
                if (pt == null) return;
                return daoTx(t('rulesLabel'), 'setRules', [Math.round(q * 100), parseInt($('dsAApproval').value, 10), parseInt($('dsAPeriod').value, 10), pt]);
            }
            case 'set-charter': {
                var ch = $('dsACharter').value.trim();
                if (bytesLen(ch) > 2000) { toast(t('errCharter')); return; }
                return daoTx(t('charterLabel'), 'setCharter', [ch]);
            }
            case 'renounce':
                if (i && i.joinAmount > 0n) { toast(t('renounceJoinOpen')); return; }
                if (!window.confirm(t('renounceConfirm'))) return;
                return daoTx(t('renounceLabel'), 'renounceAdmin', []);
        }
        void i;
    }
    async function watchAsset() {
        var eth = getEth();
        if (!eth) { toast(t('noWallet')); return; }
        if (!S.info) return;
        try {
            if (!S.account && !(await connect(false))) return;
            if (S.chainId !== CFG.chainId && !(await switchChain())) return;
            var ok = await eth.request({
                method: 'wallet_watchAsset',
                params: { type: 'ERC20', options: { address: S.daoAddr, symbol: S.info.tokenSymbol.slice(0, 11), decimals: 18 } }
            });
            if (ok) toast(t('tokenAdded'));
        } catch (e) { toast(friendly(e)); }
    }
    function setLang(l) {
        S.lang = l === 'en' ? 'en' : 'tr';
        try { localStorage.setItem('ds-lang', S.lang); } catch (e) { /* ignore */ }
        buildShell();
        renderAll();
    }
    function onClick(e) {
        var el = e.target.closest('[data-act]');
        if (!el || !S.root.contains(el) || el.disabled) return;
        if (el.tagName === 'A') return;
        e.preventDefault();
        var act = el.getAttribute('data-act');
        Promise.resolve(onAction(act, el)).catch(function (err) {
            if (window.console) console.warn('[DAO Studio]', act, err);
            toast(friendly(err));
        });
    }
    function onInput(e) {
        var tg = e.target;
        if (!tg || !tg.closest) return;
        if (tg.closest('#dsP-create')) {
            if (tg.name === 'dsCModel' || tg.name === 'dsCWeight' || tg.id === 'dsCJoinOn') updateCreateForm();
            else if (tg.id === 'dsCM') { renderCreateSummary(); }
            else renderCreateSummary();
        }
        if (tg.id === 'dsPAction') updatePropFields();
    }
    function onKey(e) {
        if (e.key === 'Enter' && e.target && e.target.id === 'dsFindAddr') { e.preventDefault(); openDao(e.target.value); }
    }

    // ------------------------------------------------------------------ start
    function init() {
        if (S.started) return true;
        S.root = document.getElementById('daoStudio');
        if (!S.root) return false;
        if (!window.ethers || !ART || !IFACE) {
            S.root.innerHTML = '<div class="info-box info-red">DAO Studio could not load: ethers.js or the contract artifact is missing.</div>';
            return false;
        }
        S.started = true;
        try { S.lang = localStorage.getItem('ds-lang') === 'en' ? 'en' : 'tr'; } catch (e) { S.lang = 'tr'; }
        S.rp = makeReadProvider();
        buildShell();
        S.root.addEventListener('click', onClick);
        S.root.addEventListener('input', onInput);
        S.root.addEventListener('change', onInput);
        S.root.addEventListener('keydown', onKey);
        bindWalletEvents();
        connect(true);
        setInterval(function () { if (isVisible()) refresh(false); }, CFG.pollMs);
        setInterval(function () { if (isVisible()) tick(); }, 1000);
        window.addEventListener('focus', function () { if (isVisible()) refresh(true); });
        var h = hashDao(), last = null;
        try { last = localStorage.getItem('ds-last'); } catch (e) { last = null; }
        if (h) openDao(h);
        else if (last) openDao(last, true);
        refresh(true);
        return true;
    }

    window.DaoStudio = {
        init: init,
        show: function () { if (init()) refresh(true); },
        open: function (a) { init(); return openDao(a); },
        state: S
    };

    // A share link (#dao=0x...) opens the DAO tab in studio mode.
    document.addEventListener('DOMContentLoaded', function () {
        if (hashDao() && typeof window.switchTab === 'function') window.switchTab('dao');
    });
    window.addEventListener('hashchange', function () {
        var h = hashDao();
        if (!h || same(h, S.daoAddr)) return;
        if (typeof window.switchTab === 'function') window.switchTab('dao');
        if (typeof window.setDaoMode === 'function') window.setDaoMode('web3');
        if (S.started) openDao(h);
    });
})();
