/* ========================================
   DAO Studio: ready-made DAO examples
   Each template fills the create form. Kinds follow the DAO types in chapter 11 of
   the course book (protocol, investment, social, service, grant), plus corporate
   structures and shared treasuries.
   model: 0 community vote, 1 board multisig, 2 vote + board signatures
   approval: basis points (5000 = more for than against, 6666 = two thirds, ...)
   period: voting period in seconds. Token amounts are whole tokens.
   Example proposals: action ids match AkadalDAO.Action; target 'me' = connected wallet.
   ======================================== */

window.DAO_TEMPLATES = [
    {
        key: 'dernek', icon: '📷', kind: 'social', model: 2, weighting: 'member', transferable: false,
        quorum: 50, approval: 5000, period: 300, proposalThreshold: 1,
        board: { size: 3, threshold: 2 }, founderTokens: 1, treasuryTokens: 0, memberTokens: 1, eth: '0.05',
        tr: {
            title: 'Fotoğraf Derneği', badge: 'Kitaptaki örnek',
            short: 'Her üyenin bir oyu var; kasadan para çıkması için 3 yöneticiden 2 imza gerekir.',
            desc: 'Kitabın 11. bölümündeki "Derneğin Anahtarı" hikayesinin zincirdeki karşılığı. Teklifler herkesin görebileceği şekilde yazılır, oylar açıkça sayılır. Üyelik tokenı devredilemez, bu yüzden her üyenin tek oyu vardır. Kabul edilen bir harcama ancak başkan, sayman ve sekreterden ikisi imzalayınca yapılır.',
            real: 'Kitaptaki dernekte anahtar başkanda, imza saymanda, karar defteri sekreterdeydi. Burada kural kontrattadır, kasa çoklu imzayla korunur, karar defteri zincirin kendisidir.',
            tryIt: 'Üç öğrenciyi yönetici yapın. Bir harcama teklifi açın, kabul ettirin ve tek imzayla yürütmeyi deneyin: kontrat izin vermez.',
            daoName: 'Fotoğraf Derneği', tokenName: 'Dernek Üyeliği', symbol: 'UYE',
            charter: 'Teklifler herkesin görebileceği şekilde yazılır. Her üyenin bir oyu vardır. Kasadan para çıkması için en az iki yöneticinin imzası gerekir.',
            examples: [
                { action: 1, title: 'Sergi bütçesi', desc: 'Yıl sonu sergisinin baskı ve çerçeve masrafı. Sergi dernek salonunda iki hafta açık kalacak.', value: '0.02', target: 'me' },
                { action: 2, title: 'Yeni üye kabulü', desc: 'Başvuran üyeye bir üyelik tokenı verilir.', value: '1', target: '' },
                { action: 0, title: 'Ekipman ödünç verme kuralı', desc: 'Kameralar en fazla bir hafta ödünç verilir. Zamanında teslim etmeyen üye bir ay ödünç alamaz.', value: '', target: '' }
            ]
        },
        en: {
            title: 'Photography Club', badge: 'From the book',
            short: 'One vote per member; 2 of 3 officers must sign before money leaves the treasury.',
            desc: 'The on-chain version of the "Key to the Club" story in chapter 11 of the book. Proposals are written where everyone can see them and votes are counted openly. Membership tokens cannot be transferred, so every member has exactly one vote. An approved expense is paid only after two of the president, treasurer and secretary sign it.',
            real: 'In the book the president held the key, the treasurer held the bank signature and the secretary kept the minutes. Here the rules live in the contract, the treasury is protected by multiple signatures and the chain is the minute book.',
            tryIt: 'Make three students officers. Pass an expense proposal and try to execute it with one signature: the contract refuses.',
            daoName: 'Photography Club', tokenName: 'Club Membership', symbol: 'MEMBER',
            charter: 'Proposals are written where everyone can see them. Every member has one vote. Money leaves the treasury only with at least two officer signatures.',
            examples: [
                { action: 1, title: 'Exhibition budget', desc: 'Printing and framing for the year-end exhibition. It runs for two weeks in the club room.', value: '0.02', target: 'me' },
                { action: 2, title: 'Admit a new member', desc: 'Give the applicant one membership token.', value: '1', target: '' },
                { action: 0, title: 'Equipment lending rule', desc: 'Cameras are lent for at most one week. A member who returns late cannot borrow for a month.', value: '', target: '' }
            ]
        }
    },
    {
        key: 'sinif', icon: '🎓', kind: 'social', model: 0, weighting: 'token', transferable: true,
        quorum: 20, approval: 5000, period: 180, proposalThreshold: 10,
        board: null, founderTokens: 100, treasuryTokens: 1000, memberTokens: 100, eth: '0.02',
        tr: {
            title: 'Sınıf DAO\'su', badge: 'Derste hemen',
            short: 'Hoca token dağıtır, sınıf oylar, kabul edilen teklifi herkes yürütür.',
            desc: 'Derste kurulacak en sade DAO. Token sahipleri oy verir, her token bir oydur. Hoca kurucu olarak öğrencilere token dağıtır, sonra yetkisini bırakır; o andan sonra hoca da sıradan bir üyedir.',
            real: 'Yönetişim tokenı, katılım eşiği ve snapshot burada ilk kez görülür. Tokenı teklif açıldıktan sonra alan öğrenci o teklifte oy veremez.',
            tryIt: 'Önce token dağıtın, sonra bir teklif açın. Teklif açıldıktan sonra token alan bir öğrenci oy vermeyi denesin.',
            daoName: 'Blokzincir Sınıfı', tokenName: 'Sınıf Oyu', symbol: 'SINIF',
            charter: 'Bu DAO dersin ortak kararları içindir. Her token bir oydur. Teklifler kısa ve gerekçeli yazılır.',
            examples: [
                { action: 0, title: 'Finalde açık kitap', desc: 'Finalde kitap ve notlar açık olsun; sorular ezber yerine yorum ölçsün.', value: '', target: '' },
                { action: 3, title: 'En iyi soruya ödül', desc: 'Bu hafta derste en iyi soruyu soran arkadaşımıza kasadan 50 token.', value: '50', target: '' },
                { action: 1, title: 'Gaz yardımı', desc: 'ETH\'si biten arkadaşımıza kasadan 0.005 ETH.', value: '0.005', target: '' }
            ]
        },
        en: {
            title: 'Class DAO', badge: 'Ready for class',
            short: 'The teacher hands out tokens, the class votes, anyone executes a passed proposal.',
            desc: 'The simplest DAO to build in class. Token holders vote and every token is one vote. The teacher, as founder, hands out tokens and then gives up the founder role; from then on the teacher is an ordinary member.',
            real: 'Governance tokens, quorum and the snapshot all appear here for the first time. A student who receives tokens after a proposal opens cannot vote on that proposal.',
            tryIt: 'Hand out tokens first, then open a proposal. Let a student who gets tokens after that try to vote.',
            daoName: 'Blockchain Class', tokenName: 'Class Vote', symbol: 'CLASS',
            charter: 'This DAO is for the shared decisions of the course. Every token is one vote. Proposals are short and give their reasons.',
            examples: [
                { action: 0, title: 'Open-book final', desc: 'Allow books and notes in the final; questions test interpretation, not memory.', value: '', target: '' },
                { action: 3, title: 'Prize for the best question', desc: '50 tokens from the treasury to the classmate who asked the best question this week.', value: '50', target: '' },
                { action: 1, title: 'Gas help', desc: '0.005 ETH from the treasury to a classmate who ran out of ETH.', value: '0.005', target: '' }
            ]
        }
    },
    {
        key: 'sirket', icon: '🏢', kind: 'corporate', model: 2, weighting: 'token', transferable: true,
        quorum: 25, approval: 5000, period: 300, proposalThreshold: 1,
        board: { size: 5, threshold: 3 }, founderTokens: 600, treasuryTokens: 0, memberTokens: 100, eth: '0.1',
        tr: {
            title: 'Anonim Şirket: Genel Kurul ve Yönetim Kurulu', badge: 'Kurumsal',
            short: 'Pay sahipleri oylar, kabul edilen kararı 5 kişilik YK\'dan 3 imza yürütür.',
            desc: 'Token şirketin payıdır: payı çok olanın oyu da çoktur ve pay devredilebilir. Genel kurul, pay sahiplerinin oylamasıdır. Genel kurulun kabul ettiği karar, Yönetim Kurulu\'nun 5 üyesinden 3\'ü imzalayınca uygulanır.',
            real: 'Türk Ticaret Kanunu\'na göre genel kurul, sermayenin en az dörtte birini karşılayan pay sahipleriyle toplanır ve kararlar toplantıdaki oyların çoğunluğuyla verilir. Bu şablon aynı eşikleri kullanır: katılım %25, evet oyları çoğunlukta.',
            tryIt: 'Kar payı teklifi açın. Genel kurul kabul etsin, sonra YK üyeleri tek tek imzalasın; üçüncü imzadan sonra ödeme yapılabilir.',
            daoName: 'Akadal Teknoloji A.Ş.', tokenName: 'Akadal Teknoloji Payı', symbol: 'PAY',
            charter: 'Şirketin amacı yazılım geliştirmektir. Genel kurul sermayenin en az dörtte biriyle toplanır. Şirket adına ödeme için Yönetim Kurulu\'ndan üç imza gerekir.',
            examples: [
                { action: 1, title: 'Kar payı ödemesi', desc: 'Dönem karından ortağa 0.01 ETH kar payı.', value: '0.01', target: 'me' },
                { action: 4, title: 'Yönetim Kurulu\'na yeni üye', desc: 'Genel kurul yeni bir YK üyesi seçer.', value: '', target: '' },
                { action: 6, title: 'İmza yetkisi: 3 yerine 2 imza', desc: 'Günlük ödemelerde iki imza yeterli olsun.', value: '2', target: '' },
                { action: 2, title: 'Sermaye artırımı', desc: 'Yeni ortak için 100 yeni pay çıkarılır.', value: '100', target: '' }
            ]
        },
        en: {
            title: 'Joint-Stock Company: General Assembly and Board', badge: 'Corporate',
            short: 'Shareholders vote; 3 of the 5 directors sign to carry out the decision.',
            desc: 'The token is a company share: more shares mean more votes, and shares can be sold. The general assembly is the shareholders\' vote. A decision the assembly approves is carried out once 3 of the 5 board members sign it.',
            real: 'Under the Turkish Commercial Code a general assembly meets when shareholders holding at least a quarter of the capital are present, and decisions take the majority of votes cast. This template uses the same thresholds: 25% quorum, more for than against.',
            tryIt: 'Open a dividend proposal. Let the assembly approve it, then have the directors sign one by one; payment is possible after the third signature.',
            daoName: 'Akadal Technology Inc.', tokenName: 'Akadal Technology Share', symbol: 'SHARE',
            charter: 'The company develops software. The general assembly meets with at least a quarter of the capital present. Payments in the company\'s name need three board signatures.',
            examples: [
                { action: 1, title: 'Dividend payment', desc: 'Pay a shareholder 0.01 ETH from this period\'s profit.', value: '0.01', target: 'me' },
                { action: 4, title: 'New board member', desc: 'The general assembly elects a new director.', value: '', target: '' },
                { action: 6, title: 'Signing rule: 2 signatures instead of 3', desc: 'Two signatures are enough for routine payments.', value: '2', target: '' },
                { action: 2, title: 'Capital increase', desc: 'Issue 100 new shares for a new partner.', value: '100', target: '' }
            ]
        }
    },
    {
        key: 'apartman', icon: '🏠', kind: 'corporate', model: 2, weighting: 'member', transferable: false,
        quorum: 50, approval: 5000, period: 300, proposalThreshold: 1,
        board: { size: 3, threshold: 2 }, founderTokens: 1, treasuryTokens: 0, memberTokens: 1, eth: '0.05',
        tr: {
            title: 'Apartman Yönetimi', badge: 'Gündelik hayat',
            short: 'Her daireye bir oy; aidat kasasından ödeme için yönetici ve denetçilerden 2 imza.',
            desc: 'Kat malikleri kurulu zincirde. Her dairenin bir oyu vardır ve oy devredilemez. Aidatlar kasada toplanır. Kurul bir harcamayı kabul ederse yönetici ve iki denetçiden ikisi imzalar, ödeme yapılır.',
            real: 'Gerçek apartmanlarda kurul hem malik sayısının hem arsa payının çoğunluğuyla toplanır. Bu demo yalnız malik sayısını sayar: daire başına bir oy.',
            tryIt: 'Asansör bakımı teklifi açın. Katılım yarının altında kalırsa, evet oyları çoğunlukta olsa bile teklifin geçmediğini gösterin.',
            daoName: 'Lale Apartmanı', tokenName: 'Lale Apt. Daire', symbol: 'DAIRE',
            charter: 'Her dairenin bir oyu vardır. Aidatlar kasada toplanır. Kasadan ödeme için yönetici ve denetçilerden iki imza gerekir.',
            examples: [
                { action: 1, title: 'Asansör bakımı', desc: 'Yıllık asansör bakımı. Bakım bir gün sürer, o gün asansör çalışmaz.', value: '0.03', target: 'me' },
                { action: 0, title: 'Bahçe düzenlemesi', desc: 'Bahçeye iki bank ve bir çöp kutusu konsun.', value: '', target: '' },
                { action: 0, title: 'Aidat artışı', desc: 'Aylık aidat 1.500 TL\'den 1.800 TL\'ye çıksın.', value: '', target: '' }
            ]
        },
        en: {
            title: 'Apartment Building', badge: 'Everyday life',
            short: 'One vote per flat; the manager and auditors need 2 signatures to pay from the dues.',
            desc: 'The owners\' assembly on-chain. Each flat has one vote and votes cannot be transferred. Dues are collected in the treasury. When the assembly approves an expense, two of the manager and the two auditors sign and the payment goes out.',
            real: 'In real Turkish apartment buildings the assembly needs a majority both of owners and of land shares. This demo counts only owners: one vote per flat.',
            tryIt: 'Open a lift maintenance proposal. Show that when turnout stays below half, the proposal fails even with more for than against.',
            daoName: 'Tulip Apartments', tokenName: 'Tulip Apt. Flat', symbol: 'FLAT',
            charter: 'Each flat has one vote. Dues are collected in the treasury. Payments need two signatures from the manager and auditors.',
            examples: [
                { action: 1, title: 'Lift maintenance', desc: 'Yearly lift service. It takes one day and the lift is off that day.', value: '0.03', target: 'me' },
                { action: 0, title: 'Garden work', desc: 'Put two benches and a bin in the garden.', value: '', target: '' },
                { action: 0, title: 'Raise the dues', desc: 'Raise the monthly dues from 1,500 TL to 1,800 TL.', value: '', target: '' }
            ]
        }
    },
    {
        key: 'multisig', icon: '🔐', kind: 'treasury', model: 1, weighting: 'token', transferable: true,
        quorum: 0, approval: 5000, period: 300, proposalThreshold: 1,
        board: { size: 3, threshold: 2 }, founderTokens: 0, treasuryTokens: 0, memberTokens: 0, eth: '0.05',
        tr: {
            title: 'Çoklu İmza Kasası', badge: 'Safe tipi',
            short: 'Oylama yok: 3 imzacıdan 2\'si imzalayınca ödeme çıkar.',
            desc: 'Bir ekibin ortak kasası. Teklifleri yalnız imzacılar açar. Bir ödemenin çıkması için 3 imzacıdan 2\'sinin imzası gerekir. Tek bir anahtar çalınsa bile kasa boşaltılamaz.',
            real: 'Kripto şirketleri ve DAO\'lar hazinelerini çoğunlukla Safe gibi çoklu imza cüzdanlarında tutar. Birçok DAO\'da token oylaması karar verir, ödemeyi de böyle bir kasa yapar.',
            tryIt: 'Eşiği 2/3\'ten 3/3\'e çıkarın, sonra bir imzacının anahtarını kaybettiğini varsayın: kasadan bir daha ödeme çıkabilir mi?',
            daoName: 'Proje Kasası', tokenName: 'Proje Kasası Tokenı', symbol: 'KASA',
            charter: 'Kasadan her ödeme en az iki imzacının onayıyla yapılır.',
            examples: [
                { action: 1, title: 'Sunucu faturası', desc: 'Bu ayın sunucu faturası.', value: '0.01', target: 'me' },
                { action: 4, title: 'Yeni imzacı', desc: 'Ekibe katılan üye imzacı olsun.', value: '', target: '' },
                { action: 6, title: 'Eşiği yükselt', desc: 'Ödemeler için üç imza gereksin.', value: '3', target: '' }
            ]
        },
        en: {
            title: 'Multisig Treasury', badge: 'Safe style',
            short: 'No vote: a payment goes out when 2 of the 3 signers sign.',
            desc: 'A team\'s shared treasury. Only signers can open proposals. A payment needs signatures from 2 of the 3 signers. Even if one key is stolen, the treasury cannot be emptied.',
            real: 'Crypto companies and DAOs usually keep their treasury in multisig wallets such as Safe. In many DAOs a token vote decides and a wallet like this makes the payment.',
            tryIt: 'Raise the threshold from 2/3 to 3/3, then assume one signer lost their key: can any payment ever leave the treasury again?',
            daoName: 'Project Treasury', tokenName: 'Project Treasury Token', symbol: 'SAFE',
            charter: 'Every payment from the treasury needs the approval of at least two signers.',
            examples: [
                { action: 1, title: 'Server bill', desc: 'This month\'s server bill.', value: '0.01', target: 'me' },
                { action: 4, title: 'New signer', desc: 'The new team member becomes a signer.', value: '', target: '' },
                { action: 6, title: 'Raise the threshold', desc: 'Require three signatures for payments.', value: '3', target: '' }
            ]
        }
    },
    {
        key: 'protokol', icon: '🦄', kind: 'protocol', model: 0, weighting: 'token', transferable: true,
        quorum: 4, approval: 5000, period: 300, proposalThreshold: 1000,
        board: null, founderTokens: 100000, treasuryTokens: 400000, memberTokens: 1000, eth: '0.02',
        tr: {
            title: 'Protokol DAO\'su', badge: 'Uniswap / Compound tipi',
            short: 'Büyük token arzı, temsilci oylama, düşük katılım eşiği (%4).',
            desc: 'Bir DeFi protokolünü token sahipleri yönetir. Her token bir oydur ve oy gücü bir temsilciye devredilebilir. Teklif açmak için yüksek bir eşik vardır, böylece herkes teklif açamaz. Kabul edilen teklifi herkes yürütebilir.',
            real: 'Uniswap\'ta bir teklifin geçmesi için 40 milyon UNI evet oyu gerekir; bu toplam arzın %4\'üdür. Token sahiplerinin çoğu oyunu kendisi kullanmaz, bir temsilciye devreder.',
            tryIt: 'Birkaç öğrenci oy gücünü bir arkadaşına devretsin. Temsilcinin tek oyla kaç kişinin yerine karar verdiğini görün.',
            daoName: 'Akadal Swap DAO', tokenName: 'Akadal Swap', symbol: 'ASWAP',
            charter: 'Protokolün ücret oranları, teşvikleri ve hazinesi token sahiplerinin oyuyla belirlenir.',
            examples: [
                { action: 0, title: 'Takas ücreti %0,30\'dan %0,25\'e', desc: 'Ücret düşerse işlem hacminin artması bekleniyor. Risk: likidite sağlayıcıların geliri azalır.', value: '', target: '' },
                { action: 3, title: 'Geliştirici hibesi', desc: 'Arayüz ekibine kasadan 10.000 token.', value: '10000', target: '' },
                { action: 7, title: 'Katılım eşiği %4\'ten %5\'e', desc: 'Az katılımlı oylamaların geçmesini zorlaştırır.', value: '5', target: '' }
            ]
        },
        en: {
            title: 'Protocol DAO', badge: 'Uniswap / Compound style',
            short: 'Large token supply, delegated voting, low quorum (4%).',
            desc: 'Token holders govern a DeFi protocol. Every token is one vote and voting power can be delegated. Opening a proposal needs a high threshold, so not everyone can propose. Anyone can execute a passed proposal.',
            real: 'On Uniswap a proposal needs 40 million UNI in favour to pass, which is 4% of the total supply. Most holders do not vote themselves; they delegate to someone.',
            tryIt: 'Let a few students delegate their voting power to one classmate. See how many people the delegate decides for with a single vote.',
            daoName: 'Akadal Swap DAO', tokenName: 'Akadal Swap', symbol: 'ASWAP',
            charter: 'The protocol\'s fees, incentives and treasury are set by token holder votes.',
            examples: [
                { action: 0, title: 'Swap fee from 0.30% to 0.25%', desc: 'A lower fee is expected to raise volume. Risk: liquidity providers earn less.', value: '', target: '' },
                { action: 3, title: 'Developer grant', desc: '10,000 tokens from the treasury to the front-end team.', value: '10000', target: '' },
                { action: 7, title: 'Quorum from 4% to 5%', desc: 'Makes low-turnout votes harder to pass.', value: '5', target: '' }
            ]
        }
    },
    {
        key: 'hibe', icon: '🌱', kind: 'grant', model: 2, weighting: 'token', transferable: true,
        quorum: 10, approval: 5000, period: 300, proposalThreshold: 10,
        board: { size: 5, threshold: 3 }, founderTokens: 100, treasuryTokens: 5000, memberTokens: 100, eth: '0.1',
        tr: {
            title: 'Hibe DAO\'su', badge: 'Gitcoin / Optimism tipi',
            short: 'Topluluk hangi projenin fon alacağını oylar, ödemeyi 5 kişilik konseyden 3 imza yapar.',
            desc: 'Ekosistemi büyütmek için fon dağıtan DAO. Başvurular teklif olarak açılır, token sahipleri oylar. Kabul edilen hibeyi bir konsey imzalar ve öder; böylece tek bir kişi kasayı yönetemez.',
            real: 'Hibe DAO\'ları ekosistem projelerine fon dağıtır. Gitcoin ve Optimism gibi topluluklarda oylama toplulukta, ödeme çoğu zaman çoklu imzalı bir konseydedir.',
            tryIt: 'İki öğrenci rakip hibe başvurusu açsın, sınıf oylasın. Kasa ikisine de yetmezse ne olur?',
            daoName: 'Açık Kaynak Hibe Fonu', tokenName: 'Hibe Oyu', symbol: 'HIBE',
            charter: 'Fon, herkesin kullanabileceği açık kaynak projelere verilir. Başvuru amacı, bütçeyi ve teslim tarihini yazar.',
            examples: [
                { action: 1, title: 'Kütüphane hibesi', desc: 'Türkçe doğal dil işleme kütüphanesine 0.03 ETH. Teslim: üç ay.', value: '0.03', target: 'me' },
                { action: 3, title: 'Öğrenci projesi', desc: 'Bitirme projesi ekibine kasadan 500 token.', value: '500', target: '' }
            ]
        },
        en: {
            title: 'Grants DAO', badge: 'Gitcoin / Optimism style',
            short: 'The community votes on which project gets funded; 3 of a 5-person council sign the payment.',
            desc: 'A DAO that funds projects to grow its ecosystem. Applications are opened as proposals and token holders vote. A council signs and pays the approved grant, so no single person controls the treasury.',
            real: 'Grant DAOs fund ecosystem projects. In communities such as Gitcoin and Optimism the vote happens in the community and the payment is usually made by a multisig council.',
            tryIt: 'Let two students open competing grant applications and the class vote. What happens if the treasury cannot pay both?',
            daoName: 'Open Source Grants Fund', tokenName: 'Grant Vote', symbol: 'GRANT',
            charter: 'Grants go to open source projects anyone can use. An application states its goal, budget and delivery date.',
            examples: [
                { action: 1, title: 'Library grant', desc: '0.03 ETH for a Turkish natural language processing library. Delivery: three months.', value: '0.03', target: 'me' },
                { action: 3, title: 'Student project', desc: '500 tokens from the treasury to a graduation project team.', value: '500', target: '' }
            ]
        }
    },
    {
        key: 'yatirim', icon: '💼', kind: 'investment', model: 0, weighting: 'token', transferable: true,
        quorum: 50, approval: 6666, period: 300, proposalThreshold: 10,
        board: null, founderTokens: 100, treasuryTokens: 0, memberTokens: 100, eth: '0.1',
        tr: {
            title: 'Yatırım Kulübü', badge: 'The DAO dersi',
            short: 'Üyeler ortak kasayla yatırım yapar; kabul için oyların üçte ikisi gerekir.',
            desc: 'Üyeler kasaya ETH koyar ve hangi projeye yatırım yapılacağını birlikte oylar. Yatırım kararı büyük olduğu için eşikler yüksektir: üyelerin yarısı katılmalı ve evet oyları en az üçte iki olmalı.',
            real: '2016\'daki The DAO böyle bir yatırım DAO\'suydu. Kontratındaki yeniden giriş hatası fonların boşaltılmasına, sonunda Ethereum\'un ikiye ayrılmasına yol açtı. Bu kontrat ödemeyi yapmadan önce teklifi "yürütüldü" diye işaretler, bu yüzden aynı ödeme iki kez yapılamaz.',
            tryIt: 'Bir yatırım teklifi açın ve oyları 60 evet, 40 hayır olacak şekilde dağıtın: çoğunluk var ama teklif geçmez.',
            daoName: 'Kampüs Yatırım Kulübü', tokenName: 'Kulüp Payı', symbol: 'YTRM',
            charter: 'Kasa ortak yatırım içindir. Her yatırım teklifi riskini ve çıkış planını yazar.',
            examples: [
                { action: 1, title: 'Girişime yatırım', desc: 'Kampüs girişimine 0.05 ETH. Risk: girişim kapanırsa para geri gelmez.', value: '0.05', target: 'me' },
                { action: 8, title: 'Kabul eşiği dörtte üç', desc: 'Yatırımlar için evet oylarının dörtte üçü gereksin.', value: '75', target: '' }
            ]
        },
        en: {
            title: 'Investment Club', badge: 'The DAO lesson',
            short: 'Members invest from a shared treasury; approval needs two thirds of the votes.',
            desc: 'Members put ETH in the treasury and vote together on what to invest in. Investments are big decisions, so the thresholds are high: half the members must vote and at least two thirds must vote for.',
            real: 'The DAO of 2016 was an investment DAO like this. A re-entrancy bug in its contract let an attacker drain the funds and in the end split Ethereum in two. This contract marks a proposal as executed before paying, so the same payment cannot happen twice.',
            tryIt: 'Open an investment proposal and split the votes 60 for, 40 against: a majority, yet the proposal fails.',
            daoName: 'Campus Investment Club', tokenName: 'Club Share', symbol: 'INVEST',
            charter: 'The treasury is for shared investments. Every investment proposal states its risk and exit plan.',
            examples: [
                { action: 1, title: 'Invest in a startup', desc: '0.05 ETH for a campus startup. Risk: if it closes, the money does not come back.', value: '0.05', target: 'me' },
                { action: 8, title: 'Approval at three quarters', desc: 'Require three quarters of the votes for investments.', value: '75', target: '' }
            ]
        }
    },
    {
        key: 'kooperatif', icon: '🌾', kind: 'service', model: 0, weighting: 'member', transferable: false,
        quorum: 50, approval: 5000, period: 300, proposalThreshold: 1,
        board: null, founderTokens: 1, treasuryTokens: 0, memberTokens: 1, eth: '0.05',
        tr: {
            title: 'Kooperatif', badge: 'Bir ortak, bir oy',
            short: 'Kaç tokenın olursa olsun her ortağın bir oyu var; ortaklık devredilemez.',
            desc: 'Ortaklar birlikte üretir ve geliri paylaşır. Elindeki token miktarı ne olursa olsun her ortağın tek oyu vardır. Ortaklık tokenı devredilemez; yeni ortak ancak oylamayla kabul edilir.',
            real: 'Kooperatiflerde oy hakkı paya değil kişiye bağlıdır. Kitapta anlatılan plutokrasi riski, yani karar gücünün varlıklı token sahiplerinde toplanması, burada ortadan kalkar.',
            tryIt: 'Bir ortağa 100 token, diğerlerine 1 token verin ve oylayın: 100 tokenlı ortak yine tek oydur.',
            daoName: 'Ege Zeytin Kooperatifi', tokenName: 'Kooperatif Ortaklığı', symbol: 'ORTAK',
            charter: 'Her ortağın bir oyu vardır. Ortaklık devredilemez. Yeni ortak genel kurul oyuyla kabul edilir.',
            examples: [
                { action: 1, title: 'Ortak sıkma makinesi', desc: 'Zeytinyağı sıkma makinesinin bu sezonki kirası.', value: '0.02', target: 'me' },
                { action: 2, title: 'Yeni ortak kabulü', desc: 'Başvuran üreticiye ortaklık tokenı verilir.', value: '1', target: '' }
            ]
        },
        en: {
            title: 'Cooperative', badge: 'One member, one vote',
            short: 'However many tokens you hold, each member has one vote; membership cannot be transferred.',
            desc: 'Members produce together and share the income. Whatever their token balance, every member has exactly one vote. Membership tokens cannot be transferred; a new member joins only by a vote.',
            real: 'In cooperatives the vote belongs to the person, not the share. The plutocracy risk described in the book, decision power collecting with wealthy token holders, does not arise here.',
            tryIt: 'Give one member 100 tokens and the others 1 token, then vote: the member with 100 tokens still has one vote.',
            daoName: 'Aegean Olive Cooperative', tokenName: 'Cooperative Membership', symbol: 'COOP',
            charter: 'Every member has one vote. Membership cannot be transferred. New members are admitted by a vote of the assembly.',
            examples: [
                { action: 1, title: 'Shared olive press', desc: 'This season\'s rent for the olive press.', value: '0.02', target: 'me' },
                { action: 2, title: 'Admit a new member', desc: 'Give the applying farmer a membership token.', value: '1', target: '' }
            ]
        }
    },
    {
        key: 'taraftar', icon: '⚽', kind: 'social', model: 0, weighting: 'token', transferable: true,
        quorum: 5, approval: 5000, period: 180, proposalThreshold: 1,
        board: null, founderTokens: 1000, treasuryTokens: 0, memberTokens: 10, eth: '0',
        tr: {
            title: 'Taraftar Tokenı', badge: 'DAO mu, anket mi?',
            short: 'Token sahipleri yalnız kulübün sorduğu küçük konularda oy verir; kulüp veto edebilir.',
            desc: 'Token sahipleri forma rengi, gol müziği gibi küçük konularda oy verir. Oylar kayda geçer ama hiçbir şeyi kendiliğinden değiştirmez. Kasa ve asıl kararlar kulüp yönetimindedir; kurucu (kulüp) oylamaları veto edebilir.',
            real: 'Galatasaray, Fenerbahçe ve Trabzonspor\'un taraftar tokenları vardır. Kitaptaki ölçütle bakın: karar gücü kimde, hazine üzerinde kim yetkili? Cevap kulüpse bu yapı bir DAO değil, bir anket sistemidir.',
            tryIt: 'Kurucu yetkisini hiç bırakmasın ve bir oylamayı veto etsin. Sonra "bu bir DAO mu?" diye tartışın.',
            daoName: 'Taraftar Kulübü', tokenName: 'Taraftar Tokenı', symbol: 'FAN',
            charter: 'Taraftar oyları kulüp yönetimine öneridir. Kulüp yönetimi oylamaları veto edebilir.',
            examples: [
                { action: 0, title: 'Yeni sezon forması', desc: 'Üçüncü forma lacivert olsun.', value: '', target: '' },
                { action: 0, title: 'Gol müziği', desc: 'Gol müziği taraftar oyuyla seçilsin.', value: '', target: '' }
            ]
        },
        en: {
            title: 'Fan Token', badge: 'A DAO or a poll?',
            short: 'Holders vote only on small questions the club asks; the club can veto.',
            desc: 'Holders vote on small things such as kit colours or the goal song. Votes are recorded but change nothing by themselves. The treasury and the real decisions stay with the club, and the founder (the club) can veto votes.',
            real: 'Clubs such as Galatasaray, Fenerbahçe and Trabzonspor have fan tokens. Apply the test from the book: who holds decision power, and who controls the treasury? If the answer is the club, this is a polling system, not a DAO.',
            tryIt: 'Keep the founder role and veto one vote. Then discuss: is this a DAO?',
            daoName: 'Supporters Club', tokenName: 'Fan Token', symbol: 'FAN',
            charter: 'Fan votes are advice to the club board. The club board may veto votes.',
            examples: [
                { action: 0, title: 'Next season\'s kit', desc: 'Make the third kit navy blue.', value: '', target: '' },
                { action: 0, title: 'Goal song', desc: 'Let fans pick the goal song.', value: '', target: '' }
            ]
        }
    },
    {
        key: 'nft', icon: '🖼️', kind: 'social', model: 0, weighting: 'token', transferable: true,
        quorum: 10, approval: 5000, period: 300, proposalThreshold: 1,
        board: null, founderTokens: 10, treasuryTokens: 0, memberTokens: 10, eth: '0.05',
        tr: {
            title: 'NFT Topluluğu', badge: 'Nouns tipi, veto hakkı',
            short: 'Topluluk kasası token oyuyla harcanır; kurucunun veto hakkı vardır.',
            desc: 'Topluluğun ortak kasası token sahiplerinin oyuyla harcanır. Kurucu yetkisini bırakmadıkça kötü niyetli teklifleri iptal edebilir (veto). Veto güvenlik sağlar ama gücü kurucuda tutar.',
            real: 'Nouns DAO\'da her NFT bir oydur. Kurucular kötü niyetli teklifleri durdurmak için bir süre veto hakkı tuttu. Bu, merkeziyetsizlik ile güvenlik arasındaki dengeye bir örnektir.',
            tryIt: 'Bir öğrenci kasanın tamamını kendine gönderen bir teklif açsın. Kurucu veto etsin, sonra yetkisini bıraksın ve aynısını tekrar deneyin.',
            daoName: 'Piksel Sanatçıları', tokenName: 'Piksel Oyu', symbol: 'PIKSEL',
            charter: 'Kasa topluluk sanatçılarını desteklemek içindir. Kurucu, kasayı tehdit eden teklifleri veto edebilir.',
            examples: [
                { action: 1, title: 'Sanatçı desteği', desc: 'Ayın sanatçısına 0.01 ETH.', value: '0.01', target: 'me' },
                { action: 1, title: 'Kasanın tamamı bana', desc: 'Kasadaki bütün ETH bu adrese gitsin. (Veto denemesi)', value: '0.05', target: 'me' }
            ]
        },
        en: {
            title: 'NFT Community', badge: 'Nouns style, veto',
            short: 'The community treasury is spent by token vote; the founder holds a veto.',
            desc: 'The community treasury is spent by token holder votes. Until the founder gives up the role, the founder can cancel malicious proposals (veto). The veto adds safety but keeps power with the founder.',
            real: 'In Nouns DAO every NFT is one vote. The founders kept a veto for a time to stop malicious proposals. It is an example of the trade-off between decentralisation and safety.',
            tryIt: 'Let a student propose sending the whole treasury to themselves. The founder vetoes, then gives up the role, and you try the same proposal again.',
            daoName: 'Pixel Artists', tokenName: 'Pixel Vote', symbol: 'PIXEL',
            charter: 'The treasury supports community artists. The founder may veto proposals that threaten the treasury.',
            examples: [
                { action: 1, title: 'Artist support', desc: '0.01 ETH to the artist of the month.', value: '0.01', target: 'me' },
                { action: 1, title: 'The whole treasury to me', desc: 'Send all the ETH in the treasury to this address. (Veto test)', value: '0.05', target: 'me' }
            ]
        }
    },
    {
        key: 'aile', icon: '👨‍👩‍👧', kind: 'treasury', model: 1, weighting: 'token', transferable: true,
        quorum: 0, approval: 5000, period: 300, proposalThreshold: 1,
        board: { size: 2, threshold: 2 }, founderTokens: 0, treasuryTokens: 0, memberTokens: 0, eth: '0.03',
        tr: {
            title: 'Aile Kumbarası', badge: 'İki imza',
            short: 'Ortak birikimden harcama için iki ebeveynin de imzası gerekir.',
            desc: 'Ailenin ortak birikimi. Oylama yoktur: harcamayı ebeveynlerden biri teklif eder, diğeri imzalarsa para çıkar. 2/2 eşik, bankadaki iki imzalı hesabın karşılığıdır.',
            real: 'Eşik tasarımında iki risk vardır. İmza sayısı az olursa çalınan bir anahtar kasayı açar; eşik çok yüksek olursa kaybedilen bir anahtar kasayı kilitler.',
            tryIt: 'Eşik 2/2 iken bir imzacı anahtarını kaybetsin: kasadan para bir daha çıkabilir mi? 2/3 ile karşılaştırın.',
            daoName: 'Yılmaz Ailesi Kumbarası', tokenName: 'Kumbara', symbol: 'AILE',
            charter: 'Birikimden yapılan her harcama iki ebeveynin onayıyla yapılır.',
            examples: [
                { action: 1, title: 'Okul gezisi', desc: 'Çocuğun okul gezisi ücreti.', value: '0.005', target: 'me' },
                { action: 1, title: 'Tatil', desc: 'Yaz tatili için ön ödeme.', value: '0.02', target: 'me' }
            ]
        },
        en: {
            title: 'Family Savings', badge: 'Two signatures',
            short: 'Spending from the shared savings needs both parents\' signatures.',
            desc: 'The family\'s shared savings. There is no vote: one parent proposes an expense and the money goes out if the other signs. A 2/2 threshold is the on-chain version of a two-signature bank account.',
            real: 'Threshold design has two risks. Too few signatures and one stolen key opens the treasury; too high a threshold and one lost key locks it.',
            tryIt: 'With a 2/2 threshold, let one signer lose their key: can money ever leave again? Compare with 2/3.',
            daoName: 'Smith Family Savings', tokenName: 'Savings', symbol: 'FAMILY',
            charter: 'Every expense from the savings needs the approval of both parents.',
            examples: [
                { action: 1, title: 'School trip', desc: 'The child\'s school trip fee.', value: '0.005', target: 'me' },
                { action: 1, title: 'Holiday', desc: 'Deposit for the summer holiday.', value: '0.02', target: 'me' }
            ]
        }
    },
    {
        key: 'bos', icon: '⚙️', kind: 'custom', model: 0, weighting: 'token', transferable: true,
        quorum: 20, approval: 5000, period: 300, proposalThreshold: 1,
        board: null, founderTokens: 100, treasuryTokens: 0, memberTokens: 100, eth: '0',
        tr: {
            title: 'Boş şablon', badge: 'Kendin ayarla',
            short: 'Bütün kuralları sen belirle.',
            desc: 'Kimlik, model, oy kuralları, kurul ve token dağılımı için sade varsayılanlarla başlar.',
            real: '', tryIt: '',
            daoName: 'Yeni DAO', tokenName: 'Yönetişim Tokenı', symbol: 'GOV',
            charter: '',
            examples: []
        },
        en: {
            title: 'Blank template', badge: 'Set it yourself',
            short: 'Choose every rule yourself.',
            desc: 'Starts with plain defaults for identity, model, voting rules, board and token distribution.',
            real: '', tryIt: '',
            daoName: 'New DAO', tokenName: 'Governance Token', symbol: 'GOV',
            charter: '',
            examples: []
        }
    }
];
