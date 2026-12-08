/* ========================================
   DeFi Studio: a real token market on Akadal Chain
   Deploys and runs AkadalDeFi (demo/contracts/AkadalDeFi.sol, compiled into
   js/defi-contract.js by demo/build_studios.js) through MetaMask.
   One contract = one token + an ETH/token pool (x * y = k) + borrowing against ETH
   + liquidation + a farm + a one-time free claim. No approvals are needed.
   ======================================== */
(function () {
    'use strict';

    var ART = window.AKADAL_DEFI_ARTIFACT;
    var TABS = ['create', 'find', 'market', 'pool', 'lend', 'events'];
    var M_TABS = ['market', 'pool', 'lend', 'events'];
    var WAD = 10n ** 18n;
    var YEAR = 31536000;
    var MAX_RATE = 10n ** 15n;          // contract cap on borrowRatePerSec
    var GAS_KEEP = 10n ** 16n;          // 0.01 ETH kept for gas when "Max" spends ETH
    var EV_ICON = { MarketCreated: '🏦', LiquidityAdded: '🌊', LiquidityRemoved: '💧', Swap: '💱', Claimed: '🚰', Deposited: '📥', Withdrawn: '📤', Borrowed: '💸', Repaid: '✅', Liquidated: '⚠️', Staked: '🌾', Unstaked: '↩️', Harvested: '🌻', Transfer: '🔁' };
    var SPEEDS = [1, 60, 1440, 43200];

    var TPL = [
        {
            key: 'kampus', icon: '🎓', eth: '1', perEth: '1000', creator: '0', claim: '100', ltv: '66.67', liq: '80', bonus: '10', apr: '10', speed: 1440, farm: '0.1',
            tr: { title: 'Kampüs parası', badge: 'Takas + çiftlik', short: 'Herkes musluktan 100 token alır, havuzda ETH ile takas eder.',
                name: 'Kampüs Puanı', symbol: 'KMP', desc: 'Sınıfın ortak parası.',
                real: 'Topluluklar ve markalar kendi puanlarını token olarak çıkarır; takas havuzu sayesinde puan her an ETH\'ye çevrilebilir.',
                tryIt: 'Herkes musluktan token alsın ve bir kısmını satsın: her satışta fiyatın düştüğünü grafikte görün.' },
            en: { title: 'Campus money', badge: 'Swap + farm', short: 'Everyone claims 100 free tokens and trades them against ETH in the pool.',
                name: 'Campus Points', symbol: 'CMP', desc: 'The shared money of the class.',
                real: 'Communities and brands issue their points as tokens; the pool lets anyone turn points into ETH at any time.',
                tryIt: 'Everyone claims tokens and sells some: watch the price fall with every sale on the chart.' }
        },
        {
            key: 'stabil', icon: '💵', eth: '2', perEth: '3000', creator: '0', claim: '0', ltv: '66.67', liq: '80', bonus: '10', apr: '5', speed: 1440, farm: '0',
            tr: { title: 'Teminatlı para (DAI gibi)', badge: 'Borç + tasfiye', short: 'ETH kilitleyen borç olarak token basar; teminat yetmezse tasfiye edilir.',
                name: 'Akadal Doları', symbol: 'ADOL', desc: 'ETH teminatıyla basılan borç parası.',
                real: 'MakerDAO\'nun DAI\'si böyle çalışır: ETH kilitleyen kişi borç olarak yeni para basar; teminatın değeri düşerse pozisyon tasfiye edilir.',
                tryIt: 'Biri ETH yatırıp sınıra yakın borç alsın; başka biri havuzdan büyük bir alım yapsın. Fiyat değişince borçlunun sağlık oranı düşer ve tasfiye düğmesi açılır.' },
            en: { title: 'Collateral-backed money (like DAI)', badge: 'Borrow + liquidate', short: 'Lock ETH to mint tokens as debt; an under-collateralized vault gets liquidated.',
                name: 'Akadal Dollar', symbol: 'ADOL', desc: 'Debt money minted against ETH collateral.',
                real: 'MakerDAO\'s DAI works this way: whoever locks ETH mints new money as debt; if the collateral loses value the position is liquidated.',
                tryIt: 'One student deposits ETH and borrows close to the limit; another makes a big buy in the pool. The price move drops the borrower\'s health and opens the liquidate button.' }
        },
        {
            key: 'oyun', icon: '🎮', eth: '0.5', perEth: '10000', creator: '0', claim: '1000', ltv: '50', liq: '75', bonus: '10', apr: '20', speed: 1440, farm: '1',
            tr: { title: 'Oyun altını', badge: 'Bol musluk', short: 'Bol ücretsiz altın ve yüksek çiftlik ödülü: enflasyonu izleyin.',
                name: 'Zindan Altını', symbol: 'ALTIN', desc: 'Oyun içi para birimi.',
                real: 'Oyun paraları sürekli basıldığında değer kaybeder; oyun ekonomistleri bu yüzden basımı ve yakımı dengeler.',
                tryIt: 'Herkes musluktan altın alıp satsın, birkaç kişi çiftliğe yatırsın: arz büyürken fiyatın nasıl düştüğüne bakın.' },
            en: { title: 'Game gold', badge: 'Generous faucet', short: 'Plenty of free gold and a high farm reward: watch the inflation.',
                name: 'Dungeon Gold', symbol: 'GOLD', desc: 'In-game currency.',
                real: 'Game currencies lose value when they are minted without limit; game economists balance minting and burning for this reason.',
                tryIt: 'Everyone claims and sells gold, a few farm it: see how the price falls while the supply grows.' }
        },
        {
            key: 'meme', icon: '🐸', eth: '0.2', perEth: '1000000', creator: '0', claim: '10000', ltv: '30', liq: '50', bonus: '15', apr: '50', speed: 1440, farm: '0',
            tr: { title: 'Meme coin', badge: 'Spekülasyon', short: 'Küçük havuz: birkaç alım fiyatı katlar, ilk satan kazanır.',
                name: 'Kurbağa Coin', symbol: 'KRBG', desc: 'Hiçbir şeye dayanmayan, yalnız ilgiyle değer kazanan token.',
                real: 'Meme coin\'lerin değeri yalnız ilgiye bağlıdır; küçük havuzda birkaç büyük alım fiyatı katlar, geç kalan zarar eder.',
                tryIt: 'Birkaç öğrenci sırayla alım yapsın, fiyat hızla yükselsin; sonra en çok tutan satsın ve çöküşü grafikte izleyin.' },
            en: { title: 'Meme coin', badge: 'Speculation', short: 'A small pool: a few buys multiply the price, the first seller wins.',
                name: 'Frog Coin', symbol: 'FROG', desc: 'A token backed by nothing but attention.',
                real: 'A meme coin is worth only the attention it gets; in a small pool a few big buys multiply the price and latecomers lose.',
                tryIt: 'A few students buy one after another and the price climbs; then the biggest holder sells: watch the crash on the chart.' }
        },
        {
            key: 'bos', icon: '✨', eth: '1', perEth: '1000', creator: '0', claim: '0', ltv: '50', liq: '75', bonus: '5', apr: '0', speed: 1, farm: '0',
            tr: { title: 'Boş şablon', badge: 'Serbest', short: 'Bütün ayarları kendiniz seçin.', name: 'Tokenim', symbol: 'TKN', desc: '' },
            en: { title: 'Blank', badge: 'Free form', short: 'Pick every setting yourself.', name: 'My Token', symbol: 'TKN', desc: '' }
        }
    ];

    var STR = {
        tr: {
            title: 'DeFi Stüdyosu', notOurs: 'Bu adres bir DeFi Stüdyosu piyasası değil.', oldVersion: 'Bu piyasa eski bir sürümle kurulmuş, stüdyo açamıyor.',
            noMine: 'Henüz piyasa yok. Kur sekmesinden bir tane kurun ya da bir adres açın.',
            tab_create: '🏗️ Kur', tab_find: '🔎 Piyasa aç', tab_market: '💱 Takas', tab_pool: '🌊 Havuz', tab_lend: '🏦 Borç', tab_events: '📜 Olaylar',
            needMarket: 'Önce bir piyasa açın ya da kurun.',
            step1: 'Örnek seçin', step2: 'Token', step3: 'Başlangıç havuzu', step4: 'Borç ve çiftlik', step5: 'Zincire yaz',
            tokName: 'Token adı', symbol: 'Sembol', description: 'Açıklama',
            launchEth: 'Havuza konacak ETH', launchEthHelp: 'Sizin cebinizden çıkar, havuzun ETH tarafı olur. En az 0,01.',
            perEth: '1 ETH kaç token', perEthHelp: 'Başlangıç fiyatı. Aynı oranda token basılıp havuza konur.',
            creatorTok: 'Kurucuya basılacak token', creatorTokHelp: 'Size kalan pay. 0 olabilir.',
            claim: 'Musluk: kişi başı ücretsiz token', claimHelp: 'Her adres bir kez alır. 0 = musluk kapalı.',
            ltv: 'Borç sınırı (teminat değerinin %)', ltvHelp: 'Örneğin %66,67: 150 birimlik teminatla en çok 100 birim borç.',
            liq: 'Tasfiye eşiği (%)', liqHelp: 'Borç, teminat değerinin bu oranını aşınca kasa tasfiye edilebilir.',
            bonus: 'Tasfiye ödülü (%)', bonusHelp: 'Tasfiye eden, ödediği borcun karşılığını bu kadar fazlasıyla ETH olarak alır.',
            apr: 'Yıllık faiz (%)', speed: 'Zaman hızı', speedHelp: 'Derste faizin görünmesi için zaman hızlandırılabilir.',
            speed1: 'Gerçek zaman', speed60: '1 dakika = 1 saat', speed1440: '1 dakika = 1 gün', speed43200: '1 dakika = 1 ay',
            farm: 'Çiftlik ödülü (token/saniye)', farmHelp: 'Havuz payını çiftliğe yatıranlara saniyede bu kadar token basılır. 0 = çiftlik kapalı.',
            deploy: 'Piyasayı zincirde kur', deployLabel: 'Piyasa kurulumu', deployedAddr: 'Adres: {a}',
            sumLaunch: 'Havuz {e} ETH ve {t} {s} ile açılır: 1 {s} = {p} ETH.', sumCreator: 'Kurucuya {t} {s} basılır.',
            sumClaim: 'Her adres musluktan bir kez {t} {s} alır.', sumNoClaim: 'Musluk kapalı: token yalnız havuzdan alınır.',
            sumBorrow: 'ETH yatıran, teminat değerinin {l} kadar {s} borç alabilir; borç {q} sınırını aşınca kasası {b} ödülle tasfiye edilir.',
            sumRate: 'Faiz: dakikada {m}.', sumNoRate: 'Borca faiz işlemez.', sumFarm: 'Çiftlik saniyede {r} {s} dağıtır.', sumNoFarm: 'Çiftlik kapalı.',
            errName: 'Token adı 1-64 karakter olmalı.', errSymbol: 'Sembol 1-11 karakter olmalı.', errLaunch: 'Havuza en az 0,01 ETH konmalı.',
            errPerEth: '1 ETH karşılığı token sayısı 0\'dan büyük ve en çok 10¹² olmalı.', errNum: '{f} okunamadı.',
            errLtv: 'Borç sınırı %10 ile %90 arasında olmalı.', errLiq: 'Tasfiye eşiği borç sınırından büyük ve en çok %95 olmalı.',
            errBonus: 'Tasfiye ödülü en çok %30 olabilir.', errBonusLine: 'Eşik ve ödül birlikte çok yüksek: eşik × (1 + ödül) %100\'ü geçemez.',
            errRate: 'Faiz bu zaman hızında çok yüksek. Faizi ya da hızı düşürün.', errFarm: 'Çiftlik ödülü en çok saniyede 1000 token olabilir.',
            errBig: '{f} çok büyük.',
            findTitle: 'Adres ya da bağlantı ile aç', chainMarkets: 'Zincirdeki piyasalar', noChainMarkets: 'Zincirde henüz piyasa yok.',
            price: 'Fiyat', pool: 'Havuz', supply: 'Toplam arz', volume: 'Hacim', swaps: 'İşlem',
            priceLine: '1 {s} = {p} ETH', priceInv: '1 ETH = {t} {s}',
            chartTitle: 'Fiyat geçmişi (her nokta bir takas)', chartEmpty: 'İlk takastan sonra grafik çizilir.',
            chartLo: 'En düşük {p} ETH', chartHi: 'En yüksek {p} ETH', chartNow: 'Şimdi {p} ETH',
            balances: 'Cüzdanınız', addToken: 'MetaMask\'a ekle', tokenAdded: 'Token MetaMask\'a eklendi.',
            claimBtn: 'Musluktan {t} {s} al', claimLabel: 'Musluk', claimed: 'Musluk payınızı aldınız.',
            swapTitle: 'Takas', buy: 'Al ({s} ← ETH)', sell: 'Sat ({s} → ETH)', youPay: 'Ödeyeceğiniz', youGet: 'Alacağınız (tahmini)',
            max: 'Tümü', impact: 'Fiyat etkisi', fee: 'Havuz ücreti', minGet: 'En az alacağınız (%1 kayma payı)',
            swapBtnBuy: '{s} al', swapBtnSell: '{s} sat', swapLabel: 'Takas',
            kTitle: 'Fiyat nasıl oluşuyor?',
            kText: 'Havuzda x = {x} ETH ve y = {y} {s} var. Çarpım k = x × y sabit kalır. ETH ile alım yapan havuza ETH ekler, havuzdan token çıkar; token azaldıkça fiyatı artar. Fiyat = x / y.',
            sendTitle: 'Token gönder', sendTo: 'Alıcı adresi', amount: 'Miktar', send: 'Gönder', sendLabel: 'Token gönderimi',
            poolTitle: 'Likidite havuzu', poolText: 'Havuza ETH ile aynı değerde token koyan, havuzdan pay alır. Her takasın %0,3 ücreti havuzda kalır; payınızı çekince payınıza düşen ETH ve tokenı alırsınız.',
            yourShare: 'Payınız', shareOf: 'havuzun {p} kadarı', underlying: 'Karşılığı', staked: 'Çiftlikte',
            addTitle: 'Havuza ekle', addEth: 'Eklenecek ETH', addNeed: 'Bunun için {t} {s} gerekir (bakiyeniz {b}).', addNoTok: 'Önce token edinin: musluk ya da takas.',
            addBtn: 'Havuza ekle', addLabel: 'Likidite ekleme',
            removeTitle: 'Payını çek', removeGet: '{p} çekerseniz {e} ETH + {t} {s} alırsınız.', removeBtn: '{p} çek', removeLabel: 'Likidite çekme', noShares: 'Çekilecek serbest payınız yok.',
            farmTitle: 'Çiftlik', farmText: 'Havuz payınızı çiftliğe yatırın: saniyede {r} {s}, yatıranlar arasında paylarına göre dağıtılır. Çiftlikteki pay havuzda kalmaya devam eder, ama çekmeden önce çiftlikten almanız gerekir.',
            farmOff: 'Bu piyasada çiftlik kapalı.', pending: 'Biriken ödül', stakeAll: 'Bütün serbest payı yatır', unstakeAll: 'Çiftlikten çek', harvest: 'Ödülü topla',
            stakeLabel: 'Çiftliğe yatırma', unstakeLabel: 'Çiftlikten çekme', harvestLabel: 'Ödül toplama',
            lendTitle: 'Teminatlı borç', lendText: 'ETH yatırıp karşılığında {s} borç alırsınız; borç yeni basılan tokendır ve ödenince yakılır. Teminatın değeri havuz fiyatıyla ölçülür: fiyat değişince sağlık oranınız da değişir.',
            oracleNote: 'Fiyat doğrudan havuzdan okunur. Büyük bir takas fiyatı anında değiştirebilir; gerçek protokoller bu yüzden dış fiyat kaynağı (oracle) kullanır.',
            collateral: 'Teminat', debt: 'Borç', limit: 'Borç sınırı', health: 'Sağlık', liqPrice: 'Tasfiye fiyatı',
            liqPriceText: '1 {s} {p} ETH\'yi geçerse tasfiye edilebilirsiniz (şimdi {n} ETH).',
            healthHelp: '1,00 tasfiye çizgisidir. Altına düşen kasayı herkes tasfiye edebilir.', noDebt: 'Borç yok',
            rateLine: 'Faiz: dakikada {m}', noRate: 'Bu piyasada faiz yok.',
            deposit: 'ETH yatır', depositLabel: 'Teminat yatırma', withdraw: 'ETH çek', withdrawLabel: 'Teminat çekme',
            borrow: 'Borç al', borrowLabel: 'Borç alma', repay: 'Borç öde', repayAll: 'Tamamını öde', repayLabel: 'Borç ödeme',
            safeMax: 'Güvenli en çok', canBorrow: 'Alabileceğiniz: {t} {s}',
            vaultsTitle: 'Kasalar', vaultsText: 'Sağlığı 1,00\'in altına düşen kasayı herkes tasfiye edebilir: borcun bir kısmını kendi {s} tokenınızla ödersiniz, karşılığını %{b} fazlasıyla teminattaki ETH\'den alırsınız.',
            noVaults: 'Henüz kimse teminat yatırmadı.', owner: 'Sahibi', liquidate: 'Tasfiye et', liqLabel: 'Tasfiye', needTokens: 'Tasfiye için {s} gerekir. Takas sekmesinden alın.',
            safe: 'güvende', atRisk: 'tasfiye edilebilir',
            evCreated: '{a} piyasayı kurdu: {n} ({s})', evAdd: '{a} havuza {e} ETH + {t} {s} ekledi', evRemove: '{a} havuzdan {e} ETH + {t} {s} çekti',
            evBuy: '{a} {e} ETH ile {t} {s} aldı', evSell: '{a} {t} {s} satıp {e} ETH aldı', evClaim: '{a} musluktan {t} {s} aldı',
            evDeposit: '{a} {e} ETH teminat yatırdı', evWithdraw: '{a} {e} ETH teminat çekti', evBorrow: '{a} {t} {s} borç aldı', evRepay: '{a} {t} {s} borç ödedi',
            evLiq: '{l}, {u} kasasını tasfiye etti: {t} {s} ödedi, {e} ETH aldı', evStake: '{a} çiftliğe pay yatırdı', evUnstake: '{a} çiftlikten pay çekti',
            evHarvest: '{a} {t} {s} ödül topladı', evTransfer: '{f} → {to}: {t} {s}',
            e_BadInput: 'Girilen değer kabul edilmedi.', e_BadAddress: 'Adres geçersiz.', e_InsufficientBalance: 'Bakiyenizde yeterli token yok.',
            e_InsufficientAllowance: 'İzin yetersiz.', e_Slippage: 'Fiyat siz onaylarken değişti. Sayfa tazelendi, tekrar deneyin.',
            e_ClaimOff: 'Bu piyasada musluk kapalı.', e_AlreadyClaimed: 'Musluk payınızı zaten aldınız.',
            e_NotEnoughCollateral: 'Teminat yetmiyor: daha az borç alın ya da daha çok ETH yatırın.', e_NoDebt: 'Ödenecek borç yok.',
            e_Healthy: 'Bu kasa sağlıklı, tasfiye edilemez.', e_FarmOff: 'Bu piyasada çiftlik kapalı.', e_NothingToHarvest: 'Toplanacak ödül yok.',
            e_PaymentFailed: 'ETH gönderilemedi.', e_Reentrancy: 'İç içe çağrı engellendi.'
        },
        en: {
            title: 'DeFi Studio', notOurs: 'This address is not a DeFi Studio market.', oldVersion: 'This market was deployed with an older version the studio cannot open.',
            noMine: 'No markets yet. Create one on the Create tab or open an address.',
            tab_create: '🏗️ Create', tab_find: '🔎 Open market', tab_market: '💱 Swap', tab_pool: '🌊 Pool', tab_lend: '🏦 Borrow', tab_events: '📜 Events',
            needMarket: 'Open or create a market first.',
            step1: 'Pick an example', step2: 'Token', step3: 'Starting pool', step4: 'Borrowing and farm', step5: 'Write to the chain',
            tokName: 'Token name', symbol: 'Symbol', description: 'Description',
            launchEth: 'ETH for the pool', launchEthHelp: 'Paid by you; it becomes the ETH side of the pool. At least 0.01.',
            perEth: 'Tokens per 1 ETH', perEthHelp: 'The starting price. Tokens are minted at this ratio into the pool.',
            creatorTok: 'Tokens minted to the creator', creatorTokHelp: 'Your own share. Can be 0.',
            claim: 'Faucet: free tokens per address', claimHelp: 'Each address claims once. 0 = no faucet.',
            ltv: 'Borrow limit (% of collateral value)', ltvHelp: 'For example 66.67 %: 150 of collateral allows at most 100 of debt.',
            liq: 'Liquidation threshold (%)', liqHelp: 'Once debt passes this share of the collateral value the vault can be liquidated.',
            bonus: 'Liquidation bonus (%)', bonusHelp: 'The liquidator receives this much extra ETH on top of the debt repaid.',
            apr: 'Yearly interest (%)', speed: 'Time speed', speedHelp: 'Speed up time so the interest becomes visible in class.',
            speed1: 'Real time', speed60: '1 minute = 1 hour', speed1440: '1 minute = 1 day', speed43200: '1 minute = 1 month',
            farm: 'Farm reward (tokens/second)', farmHelp: 'Minted every second to those who stake pool shares. 0 = no farm.',
            deploy: 'Deploy the market', deployLabel: 'Market deployment', deployedAddr: 'Address: {a}',
            sumLaunch: 'The pool opens with {e} ETH and {t} {s}: 1 {s} = {p} ETH.', sumCreator: '{t} {s} are minted to the creator.',
            sumClaim: 'Each address claims {t} {s} once.', sumNoClaim: 'No faucet: tokens come only from the pool.',
            sumBorrow: 'Depositors of ETH can borrow {s} up to {l} of the collateral value; past {q} the vault is liquidated with a {b} bonus.',
            sumRate: 'Interest: {m} per minute.', sumNoRate: 'No interest on debt.', sumFarm: 'The farm pays {r} {s} per second.', sumNoFarm: 'No farm.',
            errName: 'The token name must be 1-64 characters.', errSymbol: 'The symbol must be 1-11 characters.', errLaunch: 'Put at least 0.01 ETH in the pool.',
            errPerEth: 'Tokens per ETH must be above 0 and at most 10¹².', errNum: 'Could not read {f}.',
            errLtv: 'The borrow limit must be between 10 % and 90 %.', errLiq: 'The threshold must be above the borrow limit and at most 95 %.',
            errBonus: 'The bonus can be at most 30 %.', errBonusLine: 'Threshold and bonus together are too high: threshold × (1 + bonus) cannot pass 100 %.',
            errRate: 'The interest is too high at this time speed. Lower the rate or the speed.', errFarm: 'The farm reward can be at most 1000 tokens per second.',
            errBig: '{f} is too large.',
            findTitle: 'Open by address or link', chainMarkets: 'Markets on the chain', noChainMarkets: 'No markets on the chain yet.',
            price: 'Price', pool: 'Pool', supply: 'Total supply', volume: 'Volume', swaps: 'Swaps',
            priceLine: '1 {s} = {p} ETH', priceInv: '1 ETH = {t} {s}',
            chartTitle: 'Price history (each point is a swap)', chartEmpty: 'The chart appears after the first swap.',
            chartLo: 'Lowest {p} ETH', chartHi: 'Highest {p} ETH', chartNow: 'Now {p} ETH',
            balances: 'Your wallet', addToken: 'Add to MetaMask', tokenAdded: 'Token added to MetaMask.',
            claimBtn: 'Claim {t} {s} from the faucet', claimLabel: 'Faucet', claimed: 'You already claimed your faucet share.',
            swapTitle: 'Swap', buy: 'Buy ({s} ← ETH)', sell: 'Sell ({s} → ETH)', youPay: 'You pay', youGet: 'You get (estimate)',
            max: 'Max', impact: 'Price impact', fee: 'Pool fee', minGet: 'Minimum received (1 % slippage)',
            swapBtnBuy: 'Buy {s}', swapBtnSell: 'Sell {s}', swapLabel: 'Swap',
            kTitle: 'Where does the price come from?',
            kText: 'The pool holds x = {x} ETH and y = {y} {s}. The product k = x × y stays constant. A buyer adds ETH and takes tokens out; fewer tokens in the pool means a higher price. Price = x / y.',
            sendTitle: 'Send tokens', sendTo: 'Recipient address', amount: 'Amount', send: 'Send', sendLabel: 'Token transfer',
            poolTitle: 'Liquidity pool', poolText: 'Add tokens worth the same as your ETH and you get a share of the pool. The 0.3 % fee of every swap stays in the pool; when you withdraw you get your share of the ETH and the tokens.',
            yourShare: 'Your share', shareOf: '{p} of the pool', underlying: 'Worth', staked: 'In the farm',
            addTitle: 'Add liquidity', addEth: 'ETH to add', addNeed: 'This needs {t} {s} (your balance {b}).', addNoTok: 'Get tokens first: faucet or swap.',
            addBtn: 'Add to the pool', addLabel: 'Add liquidity',
            removeTitle: 'Withdraw your share', removeGet: 'Withdrawing {p} returns {e} ETH + {t} {s}.', removeBtn: 'Withdraw {p}', removeLabel: 'Remove liquidity', noShares: 'You have no free shares to withdraw.',
            farmTitle: 'Farm', farmText: 'Stake your pool shares: {r} {s} per second are shared among stakers by stake. Staked shares stay in the pool, but you must unstake them before withdrawing.',
            farmOff: 'This market has no farm.', pending: 'Pending reward', stakeAll: 'Stake all free shares', unstakeAll: 'Unstake', harvest: 'Harvest',
            stakeLabel: 'Stake', unstakeLabel: 'Unstake', harvestLabel: 'Harvest',
            lendTitle: 'Collateral-backed borrowing', lendText: 'Deposit ETH and borrow {s} against it; borrowed tokens are newly minted and burned on repayment. The collateral is valued at the pool price, so your health changes with the price.',
            oracleNote: 'The price is read straight from the pool. A big swap can move it instantly; real protocols use an external price source (oracle) for this reason.',
            collateral: 'Collateral', debt: 'Debt', limit: 'Borrow limit', health: 'Health', liqPrice: 'Liquidation price',
            liqPriceText: 'You can be liquidated if 1 {s} rises above {p} ETH (now {n} ETH).',
            healthHelp: '1.00 is the liquidation line. Anyone can liquidate a vault below it.', noDebt: 'No debt',
            rateLine: 'Interest: {m} per minute', noRate: 'No interest in this market.',
            deposit: 'Deposit ETH', depositLabel: 'Deposit', withdraw: 'Withdraw ETH', withdrawLabel: 'Withdraw',
            borrow: 'Borrow', borrowLabel: 'Borrow', repay: 'Repay', repayAll: 'Repay all', repayLabel: 'Repay',
            safeMax: 'Safe max', canBorrow: 'You can borrow: {t} {s}',
            vaultsTitle: 'Vaults', vaultsText: 'Anyone can liquidate a vault whose health is below 1.00: you repay part of the debt with your own {s} and receive its value plus {b} % from the vault\'s ETH.',
            noVaults: 'Nobody has deposited collateral yet.', owner: 'Owner', liquidate: 'Liquidate', liqLabel: 'Liquidation', needTokens: 'Liquidating needs {s}. Buy some on the Swap tab.',
            safe: 'safe', atRisk: 'can be liquidated',
            evCreated: '{a} created the market: {n} ({s})', evAdd: '{a} added {e} ETH + {t} {s} to the pool', evRemove: '{a} withdrew {e} ETH + {t} {s} from the pool',
            evBuy: '{a} bought {t} {s} for {e} ETH', evSell: '{a} sold {t} {s} for {e} ETH', evClaim: '{a} claimed {t} {s} from the faucet',
            evDeposit: '{a} deposited {e} ETH collateral', evWithdraw: '{a} withdrew {e} ETH collateral', evBorrow: '{a} borrowed {t} {s}', evRepay: '{a} repaid {t} {s}',
            evLiq: '{l} liquidated {u}: repaid {t} {s}, received {e} ETH', evStake: '{a} staked pool shares', evUnstake: '{a} unstaked pool shares',
            evHarvest: '{a} harvested {t} {s}', evTransfer: '{f} → {to}: {t} {s}',
            e_BadInput: 'The value was not accepted.', e_BadAddress: 'Invalid address.', e_InsufficientBalance: 'Not enough tokens in your balance.',
            e_InsufficientAllowance: 'Allowance too low.', e_Slippage: 'The price moved while you confirmed. The page is refreshed, try again.',
            e_ClaimOff: 'This market has no faucet.', e_AlreadyClaimed: 'You already claimed your faucet share.',
            e_NotEnoughCollateral: 'Not enough collateral: borrow less or deposit more ETH.', e_NoDebt: 'There is no debt to repay.',
            e_Healthy: 'This vault is healthy and cannot be liquidated.', e_FarmOff: 'This market has no farm.', e_NothingToHarvest: 'Nothing to harvest.',
            e_PaymentFailed: 'The ETH payment failed.', e_Reentrancy: 'Nested call blocked.'
        }
    };

    var K = StudioKit.make({
        name: 'DeFi Studio', key: 'defi', rootId: 'defiStudio', prefix: 'fs', icon: '🏦',
        artifact: ART, versionPrefix: 'AkadalDeFi/', str: STR, firstTab: 'create',
        load: load, renderAll: renderAll, rebuild: buildShell, onAction: onAction, onInput: onInput, onKey: onKey, tick: tick,
        addrTags: function (a) { return S.info && K.same(a, S.info.creator) ? '<span class="ds-tag founder">' + t('creator') + '</span>' : ''; },
        onAccount: function () { S.acc = null; }
    });
    var S = K.S, t = K.t, esc = K.esc, $ = K.$;
    S.c = null; S.info = null; S.acc = null; S.vaults = []; S.events = []; S.evFrom = 0; S.readAt = 0;
    S.tplKey = 'kampus'; S.dir = 'buy';

    // ------------------------------------------------------------------ helpers
    function findTpl(k) { for (var i = 0; i < TPL.length; i++) if (TPL[i].key === k) return TPL[i]; return null; }
    function tplIcon(k) { var tp = findTpl(k); return tp ? tp.icon : '🏦'; }
    function L(tp) { return tp[S.lang] || tp.tr; }
    function sym() { return S.info ? esc(S.info.symbol) : ''; }
    function tok(x, dec) { return K.fmtUnits(x, dec == null ? 4 : dec); }
    function eth(x, dec) { return K.fmtUnits(x, dec == null ? 4 : dec); }
    function amountOut(a, rIn, rOut) {
        if (a <= 0n || rIn <= 0n || rOut <= 0n) return 0n;
        var w = a * 9970n;
        return w * rOut / (rIn * 10000n + w);
    }
    // ETH per token as wei per 1e18 token units
    function priceWei(i) { return i && i.reserveToken > 0n ? i.reserveEth * WAD / i.reserveToken : 0n; }
    function tokPerEth(i) { return i && i.reserveEth > 0n ? i.reserveToken * WAD / i.reserveEth : 0n; }
    function pctMin(rate) {
        // interest per minute as a percent string
        var v = Number(rate) * 60 / 1e16;
        return S.lang === 'tr' ? '%' + v.toLocaleString('tr-TR', { maximumSignificantDigits: 3 }) : v.toLocaleString('en-US', { maximumSignificantDigits: 3 }) + '%';
    }
    function healthText(bps) {
        if (bps == null || bps >= 2n ** 255n) return '∞';
        return K.fmtNum(Number(bps) / 10000, 2);
    }
    function readPct(id, label, errs) {
        var s = String(($(id) && $(id).value) || '').trim().replace(',', '.');
        var v = Number(s);
        if (s === '' || !isFinite(v) || v < 0) { errs.push(t('errNum', { f: label })); return 0; }
        return Math.round(v * 100);
    }
    function readTok(id, label, errs, allowZero) {
        var raw = ($(id) && $(id).value) || '';
        var v = K.parseAmt(raw, allowZero);
        if (v == null) { errs.push(t('errNum', { f: label })); return 0n; }
        return v;
    }

    // ------------------------------------------------------------------ open / load
    async function openMarket(input, silent) {
        try {
            var r = await K.checkContract(input, silent);
            if (!r) return false;
            S.addr = r.addr; S.c = r.contract; S.info = null; S.acc = null; S.vaults = []; S.events = []; S.evFrom = 0;
            K.setLast(r.addr);
            K.setHash(r.addr);
            showTab('market');
            await K.refresh(true);
            if (S.info) K.remember(S.addr, S.info.name, S.info.symbol, S.info.template, K.same(S.account, S.info.creator));
            return true;
        } catch (e) {
            if (window.console) console.warn('[DeFi Studio] open', e);
            if (!silent) K.toast(K.friendly(e));
            return false;
        }
    }
    function closeMarket() {
        S.addr = null; S.c = null; S.info = null; S.acc = null; S.vaults = []; S.events = [];
        K.setLast(null); K.setHash(null);
        showTab('find');
        renderAll();
    }
    async function load() {
        var c = S.c;
        if (!c) return;
        var res = await Promise.all([c.info(), S.account ? c.account(S.account) : null, c.vaults(0, 0)]);
        if (c !== S.c) return;
        var r = res[0];
        var i = {
            version: r.version, name: r.name, symbol: r.symbol, template: r.template, description: r.description, creator: r.creator,
            createdAtBlock: Number(r.createdAtBlock), totalSupply: BigInt(r.totalSupply), reserveEth: BigInt(r.reserveEth), reserveToken: BigInt(r.reserveToken),
            totalShares: BigInt(r.totalShares), swapCount: Number(r.swapCount), volumeEth: BigInt(r.volumeEth), claimAmount: BigInt(r.claimAmount),
            maxLtvBps: Number(r.maxLtvBps), liqThresholdBps: Number(r.liqThresholdBps), liqBonusBps: Number(r.liqBonusBps), borrowRatePerSec: BigInt(r.borrowRatePerSec),
            totalDebt: BigInt(r.totalDebt), totalCollateral: BigInt(r.totalCollateral), borrowerCount: Number(r.borrowerCount),
            rewardPerSec: BigInt(r.rewardPerSec), totalStaked: BigInt(r.totalStaked)
        };
        var a = res[1];
        S.acc = a ? {
            tokens: BigInt(a.tokens), shares: BigInt(a.shares), staked: BigInt(a.staked), pendingReward: BigInt(a.pendingReward), claimed: !!a.claimed,
            collateral: BigInt(a.collateral), debt: BigInt(a.debt), maxBorrow: BigInt(a.maxBorrow), healthBps: BigInt(a.healthBps)
        } : null;
        S.vaults = res[2].map(function (v) { return { owner: v.owner, collateral: BigInt(v.collateral), debt: BigInt(v.debt), healthBps: BigInt(v.healthBps) }; });
        S.info = i;
        S.readAt = Date.now();
        await loadEvents(c, i.createdAtBlock);
    }
    async function loadEvents(c, createdAt) {
        if (!S.evFrom) S.evFrom = createdAt;
        var to = await S.rp.getBlockNumber();
        if (to < S.evFrom) return;
        var logs = await S.rp.getLogs({ address: S.addr, fromBlock: S.evFrom, toBlock: to });
        if (c !== S.c) return;
        logs.forEach(function (lg) {
            try {
                var ev = K.IFACE.parseLog(lg);
                if (ev) S.events.push({ name: ev.name, args: ev.args, block: lg.blockNumber, tx: lg.transactionHash });
            } catch (e) { /* not ours */ }
        });
        if (S.events.length > 2000) S.events = S.events.slice(-2000);
        S.evFrom = to + 1;
    }

    // ------------------------------------------------------------------ shell
    function buildShell() {
        S.root.innerHTML =
            '<div class="ds-bar ds-walletbar" id="fsWallet"></div>' +
            '<div class="ds-bar ds-daobar" id="fsBar" hidden></div>' +
            '<div class="ds-tabs" id="fsTabs" role="tablist"></div>' +
            '<div class="ds-tx" id="fsTx" hidden></div>' +
            TABS.map(function (k) { return '<div class="ds-panel" id="fsP-' + k + '" hidden></div>'; }).join('');
        buildCreate();
        buildFind();
        buildMarket();
        buildPool();
        buildLend();
        showTab(S.tab);
        K.renderTx();
    }
    function showTab(k) {
        if (M_TABS.indexOf(k) >= 0 && !S.addr) k = 'create';
        S.tab = k;
        TABS.forEach(function (x) { var p = $('fsP-' + x); if (p) p.hidden = x !== k; });
        renderTabs();
        if (k === 'find') renderFind();
        renderAll();
    }
    function renderAll() {
        K.setHtml($('fsWallet'), K.walletBarHtml());
        renderBar(); renderTabs(); K.renderTx();
        if (!S.addr) return;
        if (S.tab === 'market') renderMarket();
        if (S.tab === 'pool') renderPool();
        if (S.tab === 'lend') renderLend();
        if (S.tab === 'events') renderEvents();
    }
    function renderBar() {
        var el = $('fsBar');
        if (!el) return;
        if (!S.addr) { el.hidden = true; return; }
        el.hidden = false;
        var i = S.info;
        K.setHtml(el, '<span class="ds-dao-icon">' + (i ? tplIcon(i.template) : '🏦') + '</span>' +
            '<div class="ds-dao-id"><div class="ds-dao-name">' + (i ? esc(i.name) + ' <span class="ds-muted">(' + sym() + ')</span>' : t('loading')) + '</div>' +
            '<div class="ds-mono ds-muted ds-dao-addr">' + S.addr + '</div></div>' +
            (i ? '<span class="ds-pill">' + t('priceLine', { s: sym(), p: eth(priceWei(i), 8) }) + '</span>' : '') +
            '<span class="ds-grow"></span>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="copy" data-val="' + S.addr + '">⧉ ' + t('copyAddr') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="share">🔗 ' + t('share') + '</button>' +
            '<a class="btn btn-sm btn-ghost" href="' + K.CFG.explorer + '/account/' + S.addr + '" target="_blank" rel="noopener">↗ ' + t('explorer') + '</a>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="close-market" title="' + t('remove') + '">✕</button>');
    }
    function renderTabs() {
        var el = $('fsTabs');
        if (!el) return;
        K.setHtml(el, TABS.map(function (k) {
            var dis = M_TABS.indexOf(k) >= 0 && !S.addr;
            return '<button type="button" role="tab" class="ds-tab' + (S.tab === k ? ' active' : '') + '" data-act="tab" data-tab="' + k + '"' +
                (dis ? ' disabled title="' + esc(t('needMarket')) + '"' : '') + '>' + t('tab_' + k) + '</button>';
        }).join(''));
    }
    // Re-render a panel part without wiping an input the user is typing in.
    function setPart(id, html) {
        var el = $(id);
        if (!el) return;
        var ae = document.activeElement;
        if (ae && el.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
        K.setHtml(el, html);
    }
    function loadingHtml() { return '<div class="card"><p class="ds-empty"><span class="ds-spinner"></span> ' + t('loading') + '</p></div>'; }

    // ------------------------------------------------------------------ create
    function buildCreate() {
        var tpls = TPL.map(function (tp) {
            var l = L(tp);
            return '<button type="button" class="ds-tpl" data-act="tpl" data-key="' + tp.key + '">' +
                '<span class="ds-tpl-top"><span class="ds-tpl-icon">' + tp.icon + '</span><span class="ds-tpl-badge">' + esc(l.badge) + '</span></span>' +
                '<span class="ds-tpl-title">' + esc(l.title) + '</span><span class="ds-tpl-short">' + esc(l.short) + '</span></button>';
        }).join('');
        var inp = function (id, step) { return '<input id="' + id + '" type="text" inputmode="decimal" class="form-input form-input-sm"' + (step ? '' : '') + '>'; };
        $('fsP-create').innerHTML =
            '<div class="card"><div class="card-title">1. ' + t('step1') + '</div><div class="ds-tpl-grid">' + tpls + '</div><div id="fsTplInfo" class="ds-tpl-info"></div></div>' +
            '<div class="card"><div class="card-title">2. ' + t('step2') + '</div><div class="ds-row">' +
            K.field('fsCName', t('tokName'), '<input id="fsCName" class="form-input form-input-sm" maxlength="64">', 'ds-wide') +
            K.field('fsCSymbol', t('symbol'), '<input id="fsCSymbol" class="form-input form-input-sm" maxlength="11">', 'ds-narrow') + '</div>' +
            K.field('fsCDesc', t('description'), '<textarea id="fsCDesc" class="form-input form-textarea ds-textarea" rows="2" maxlength="1000"></textarea>') + '</div>' +
            '<div class="card"><div class="card-title">3. ' + t('step3') + '</div><div class="ds-row">' +
            K.field('fsCEth', t('launchEth'), inp('fsCEth'), '', t('launchEthHelp')) +
            K.field('fsCPerEth', t('perEth'), inp('fsCPerEth'), '', t('perEthHelp')) +
            K.field('fsCCreator', t('creatorTok'), inp('fsCCreator'), '', t('creatorTokHelp')) +
            K.field('fsCClaim', t('claim'), inp('fsCClaim'), '', t('claimHelp')) + '</div></div>' +
            '<div class="card"><div class="card-title">4. ' + t('step4') + '</div><div class="ds-row">' +
            K.field('fsCLtv', t('ltv'), inp('fsCLtv'), '', t('ltvHelp')) +
            K.field('fsCLiq', t('liq'), inp('fsCLiq'), '', t('liqHelp')) +
            K.field('fsCBonus', t('bonus'), inp('fsCBonus'), '', t('bonusHelp')) + '</div><div class="ds-row">' +
            K.field('fsCApr', t('apr'), inp('fsCApr')) +
            K.field('fsCSpeed', t('speed'), '<select id="fsCSpeed" class="form-select form-input-sm">' + SPEEDS.map(function (x) {
                return '<option value="' + x + '">' + t('speed' + x) + '</option>';
            }).join('') + '</select>', '', t('speedHelp')) +
            K.field('fsCFarm', t('farm'), inp('fsCFarm'), '', t('farmHelp')) + '</div></div>' +
            '<div class="card ds-deploy-card"><div class="card-title">5. ' + t('step5') + '</div>' +
            '<div id="fsCSummary" class="ds-summary"></div><div id="fsCErrors" class="ds-errors"></div>' +
            '<button type="button" class="btn btn-purple btn-full" data-act="deploy">🏦 ' + t('deploy') + '</button><div id="fsCResult"></div></div>';
        applyTemplate(S.tplKey);
    }
    function applyTemplate(key) {
        var tp = findTpl(key) || TPL[0];
        S.tplKey = tp.key;
        var l = L(tp);
        K.val('fsCName', l.name); K.val('fsCSymbol', l.symbol); K.val('fsCDesc', l.desc);
        var dot = function (x) { return S.lang === 'tr' ? String(x).replace('.', ',') : String(x); };
        K.val('fsCEth', dot(tp.eth)); K.val('fsCPerEth', tp.perEth); K.val('fsCCreator', tp.creator); K.val('fsCClaim', tp.claim);
        K.val('fsCLtv', dot(tp.ltv)); K.val('fsCLiq', dot(tp.liq)); K.val('fsCBonus', dot(tp.bonus)); K.val('fsCApr', dot(tp.apr));
        K.val('fsCSpeed', String(tp.speed)); K.val('fsCFarm', dot(tp.farm));
        S.root.querySelectorAll('#fsP-create .ds-tpl').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-key') === tp.key); });
        var h = '<div class="ds-tpl-desc"><strong>' + tp.icon + ' ' + esc(l.title) + '.</strong> ' + esc(l.short) + '</div>';
        if (l.real) h += '<div class="ds-tpl-note"><strong>' + t('tplReal') + ':</strong> ' + esc(l.real) + '</div>';
        if (l.tryIt) h += '<div class="ds-tpl-note"><strong>' + t('tplTry') + ':</strong> ' + esc(l.tryIt) + '</div>';
        K.setHtml($('fsTplInfo'), h);
        K.setHtml($('fsCResult'), '');
        renderCreateSummary();
    }
    function readCreate() {
        var f = { errs: [] }, e = f.errs;
        f.name = $('fsCName').value.trim();
        f.symbol = $('fsCSymbol').value.trim();
        f.desc = $('fsCDesc').value.trim();
        if (!f.name || new TextEncoder().encode(f.name).length > 64) e.push(t('errName'));
        if (!f.symbol || new TextEncoder().encode(f.symbol).length > 11) e.push(t('errSymbol'));
        f.eth = readTok('fsCEth', t('launchEth'), e, false);
        if (f.eth && f.eth < 10n ** 16n) e.push(t('errLaunch'));
        f.perEth = readTok('fsCPerEth', t('perEth'), e, false);
        if (f.perEth > 10n ** 30n) e.push(t('errPerEth'));
        f.creator = readTok('fsCCreator', t('creatorTok'), e, true);
        if (f.creator > 10n ** 30n) e.push(t('errBig', { f: t('creatorTok') }));
        f.claim = readTok('fsCClaim', t('claim'), e, true);
        if (f.claim > 10n ** 27n) e.push(t('errBig', { f: t('claim') }));
        f.ltv = readPct('fsCLtv', t('ltv'), e);
        f.liq = readPct('fsCLiq', t('liq'), e);
        f.bonus = readPct('fsCBonus', t('bonus'), e);
        if (f.ltv < 1000 || f.ltv > 9000) e.push(t('errLtv'));
        if (f.liq <= f.ltv || f.liq > 9500) e.push(t('errLiq'));
        if (f.bonus > 3000) e.push(t('errBonus'));
        else if (f.liq * (10000 + f.bonus) > 1e8) e.push(t('errBonusLine'));
        var aprBps = readPct('fsCApr', t('apr'), e);
        f.speed = Number($('fsCSpeed').value) || 1;
        // rate per second (WAD) = APR × speed / seconds per year
        f.rate = BigInt(aprBps) * BigInt(f.speed) * WAD / (10000n * BigInt(YEAR));
        if (f.rate > MAX_RATE) e.push(t('errRate'));
        f.farm = readTok('fsCFarm', t('farm'), e, true);
        if (f.farm > 1000n * WAD) e.push(t('errFarm'));
        return f;
    }
    function renderCreateSummary() {
        var f = readCreate(), s = esc($('fsCSymbol').value.trim() || '?');
        var out = [];
        if (f.eth > 0n && f.perEth > 0n) {
            var pool = f.eth * f.perEth / WAD;
            out.push(t('sumLaunch', { e: eth(f.eth), t: tok(pool, 2), s: s, p: eth(pool > 0n ? f.eth * WAD / pool : 0n, 8) }));
        }
        if (f.creator > 0n) out.push(t('sumCreator', { t: tok(f.creator, 2), s: s }));
        out.push(f.claim > 0n ? t('sumClaim', { t: tok(f.claim, 2), s: s }) : t('sumNoClaim'));
        out.push(t('sumBorrow', { s: s, l: K.pct(f.ltv), q: K.pct(f.liq), b: K.pct(f.bonus) }));
        out.push(f.rate > 0n ? t('sumRate', { m: pctMin(f.rate) }) : t('sumNoRate'));
        out.push(f.farm > 0n ? t('sumFarm', { r: tok(f.farm), s: s }) : t('sumNoFarm'));
        K.setHtml($('fsCSummary'), '<ul class="ds-rules">' + out.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>');
        K.setHtml($('fsCErrors'), f.errs.length ? '<ul>' + f.errs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '');
    }
    async function deploy() {
        var f = readCreate();
        if (f.errs.length) { renderCreateSummary(); K.toast(t('fixErrors')); return; }
        var a = await K.deploy(t('deployLabel'), {
            name: f.name, symbol: f.symbol, template: S.tplKey, description: f.desc,
            tokensPerEth: f.perEth, creatorTokens: f.creator, claimAmount: f.claim,
            maxLtvBps: BigInt(f.ltv), liqThresholdBps: BigInt(f.liq), liqBonusBps: BigInt(f.bonus),
            borrowRatePerSec: f.rate, rewardPerSec: f.farm
        }, f.eth);
        if (!a) return;
        K.remember(a, f.name, f.symbol, S.tplKey, true);
        K.setHtml($('fsCResult'), '<div class="info-box info-green ds-result"><strong>✅ ' + t('deployed') + '</strong> ' +
            t('deployedAddr', { a: '<span class="ds-mono">' + a + '</span>' }) + '</div>');
        await openMarket(a);
    }

    // ------------------------------------------------------------------ find
    function buildFind() {
        $('fsP-find').innerHTML =
            '<div class="card"><div class="card-title">🔎 ' + t('findTitle') + '</div>' +
            '<div class="ds-inline"><input id="fsFindAddr" class="form-input form-input-sm ds-mono" placeholder="' + esc(t('findPh')) + '">' +
            '<button type="button" class="btn btn-sm btn-blue" data-act="open">' + t('open') + '</button></div></div>' +
            '<div class="card"><div class="card-title">🗂️ ' + t('mine') + '</div><div id="fsFindMine"></div></div>' +
            '<div class="card"><div class="ds-list-head"><div class="card-title">⛓️ ' + t('chainMarkets') + '</div>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="scan">🔄 ' + t('scan') + '</button></div><div id="fsFindChain"></div></div>';
    }
    function renderFind() {
        K.setHtml($('fsFindMine'), K.findListHtml(tplIcon));
        var c = S.chainList, h = '';
        if (S.scanning) h = '<p class="ds-empty"><span class="ds-spinner"></span> ' + t('scanning') + '</p>';
        else if (c && !c.length) h = '<p class="ds-empty">' + t('noChainMarkets') + '</p>';
        else if (c) {
            h = '<div class="table-wrap"><table class="ds-table"><thead><tr><th>' + t('tokName') + '</th><th>' + t('creator') + '</th><th class="r">' + t('block') + '</th><th></th></tr></thead><tbody>' +
                c.map(function (d) {
                    return '<tr><td>' + tplIcon(d.template) + ' ' + esc(d.name) + ' <span class="ds-muted">(' + esc(d.symbol) + ')</span></td><td>' + K.addrHtml(d.creator) + '</td>' +
                        '<td class="r">#' + K.fmtInt(d.block) + '</td><td><button type="button" class="btn btn-sm btn-ghost" data-act="open" data-val="' + d.addr + '">' + t('open') + '</button></td></tr>';
                }).join('') + '</tbody></table></div>';
        }
        K.setHtml($('fsFindChain'), h);
    }
    async function scan() {
        if (S.scanning) return;
        S.scanning = true; renderFind();
        try {
            var list = await K.scanCreated('MarketCreated');
            S.chainList = list.filter(function (x) { return x.args.template !== 'test'; }).slice(0, 200).map(function (x) {
                return { addr: x.addr, creator: x.args.creator, name: x.args.name, symbol: x.args.symbol, template: x.args.template, block: x.block };
            });
        } catch (e) { K.toast(K.friendly(e)); }
        S.scanning = false;
        renderFind();
    }

    // ------------------------------------------------------------------ market (swap)
    function buildMarket() {
        $('fsP-market').innerHTML =
            '<div id="fsMTop"></div>' +
            '<div class="ds-grid2">' +
            '<div class="card"><div class="card-title">💱 ' + t('swapTitle') + '</div>' +
            '<div class="ds-filter ds-mb"><button type="button" class="ds-fbtn" data-act="dir" data-d="buy" id="fsDirBuy"></button>' +
            '<button type="button" class="ds-fbtn" data-act="dir" data-d="sell" id="fsDirSell"></button></div>' +
            '<label class="form-label" for="fsSwapIn" id="fsSwapInLabel"></label>' +
            '<div class="ds-inline"><input id="fsSwapIn" type="text" inputmode="decimal" class="form-input form-input-sm" placeholder="0">' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="swap-max">' + t('max') + '</button></div>' +
            '<div id="fsSwapPrev" class="fs-swap-prev"></div>' +
            '<button type="button" class="btn btn-green btn-full" data-act="swap" id="fsSwapBtn"></button></div>' +
            '<div class="card" id="fsMWallet"></div></div>' +
            '<div class="card"><div class="card-title">📈 ' + t('chartTitle') + '</div><div id="fsChart"></div><div id="fsK" class="ds-help ds-mt"></div></div>' +
            '<div class="card"><div class="card-title">📤 ' + t('sendTitle') + '</div><div class="ds-inline">' +
            '<input id="fsSendTo" class="form-input form-input-sm ds-mono" placeholder="' + esc(t('sendTo')) + '">' +
            '<input id="fsSendAmt" type="text" inputmode="decimal" class="form-input form-input-sm fs-amt" placeholder="' + esc(t('amount')) + '">' +
            '<button type="button" class="btn btn-sm btn-blue" data-act="send">' + t('send') + '</button></div></div>';
        setDir(S.dir);
    }
    function setDir(d) {
        S.dir = d === 'sell' ? 'sell' : 'buy';
        var s = S.info ? S.info.symbol : 'TOKEN';
        var b = $('fsDirBuy'), x = $('fsDirSell');
        if (!b) return;
        b.textContent = t('buy', { s: s }); x.textContent = t('sell', { s: s });
        b.classList.toggle('active', S.dir === 'buy'); x.classList.toggle('active', S.dir === 'sell');
        $('fsSwapInLabel').textContent = t('youPay') + ' (' + (S.dir === 'buy' ? 'ETH' : s) + ')';
        $('fsSwapBtn').textContent = (S.dir === 'buy' ? '🛒 ' : '💰 ') + t(S.dir === 'buy' ? 'swapBtnBuy' : 'swapBtnSell', { s: s });
        $('fsSwapBtn').className = 'btn btn-full ' + (S.dir === 'buy' ? 'btn-green' : 'btn-orange');
        renderSwapPreview();
    }
    function swapCalc() {
        var i = S.info;
        if (!i) return null;
        var raw = $('fsSwapIn') ? $('fsSwapIn').value : '';
        if (!String(raw).trim()) return { empty: true };
        var a = K.parseAmt(raw, false);
        if (a == null) return { err: t('errAmount', { a: esc(raw) }) };
        var buy = S.dir === 'buy';
        var rIn = buy ? i.reserveEth : i.reserveToken, rOut = buy ? i.reserveToken : i.reserveEth;
        var out = amountOut(a, rIn, rOut);
        var spot = Number(rOut) / Number(rIn), exec = Number(out) / Number(a);
        return { a: a, out: out, min: out * 99n / 100n, impact: Math.max(0, 1 - exec / spot / 0.997) * 100, buy: buy };
    }
    function renderSwapPreview() {
        var el = $('fsSwapPrev');
        if (!el) return;
        var r = swapCalc();
        if (!r || r.empty) { K.setHtml(el, ''); return; }
        if (r.err) { K.setHtml(el, '<div class="ds-errors">' + r.err + '</div>'); return; }
        var outSym = r.buy ? sym() : 'ETH';
        var imp = r.impact;
        K.setHtml(el, '<div class="ds-kv"><span>' + t('youGet') + '</span><strong>' + (r.buy ? tok(r.out) : eth(r.out, 6)) + ' ' + outSym + '</strong></div>' +
            '<div class="ds-kv"><span>' + t('impact') + '</span><span class="' + (imp > 10 ? 'fs-bad' : imp > 3 ? 'fs-warn' : '') + '">' + (S.lang === 'tr' ? '%' : '') + K.fmtNum(imp, 2) + (S.lang === 'tr' ? '' : '%') + '</span></div>' +
            '<div class="ds-kv"><span>' + t('fee') + '</span><span>' + (S.lang === 'tr' ? '%0,3' : '0.3%') + '</span></div>' +
            '<div class="ds-kv"><span>' + t('minGet') + '</span><span>' + (r.buy ? tok(r.min) : eth(r.min, 6)) + ' ' + outSym + '</span></div>');
    }
    function renderMarket() {
        var i = S.info;
        if (!i) { setPart('fsMTop', loadingHtml()); return; }
        setDir(S.dir);
        setPart('fsMTop', '<div class="card"><div class="te-metrics">' +
            K.metric(t('price') + ' (1 ' + sym() + ')', eth(priceWei(i), 8) + ' ETH<div class="ds-muted fs-sub">' + t('priceInv', { s: sym(), t: tok(tokPerEth(i), 2) }) + '</div>', 'purple') +
            K.metric(t('pool'), eth(i.reserveEth) + ' ETH<div class="ds-muted fs-sub">' + tok(i.reserveToken, 2) + ' ' + sym() + '</div>', 'blue') +
            K.metric(t('volume'), eth(i.volumeEth) + ' ETH<div class="ds-muted fs-sub">' + K.fmtInt(i.swapCount) + ' ' + t('swaps') + '</div>', 'green') +
            K.metric(t('supply'), tok(i.totalSupply, 2) + ' ' + sym(), 'orange') + '</div>' +
            (i.description ? '<p class="ds-help ds-mt">' + esc(i.description) + '</p>' : '') + '</div>');
        var a = S.acc, w = '<div class="card-title">👛 ' + t('balances') + '</div>';
        if (!S.account) w += '<p class="ds-help">' + t('needWallet') + '</p>';
        else {
            w += '<div class="ds-kv"><span>ETH</span><strong>' + (S.ethBal == null ? '…' : eth(S.ethBal)) + '</strong></div>' +
                '<div class="ds-kv"><span>' + sym() + '</span><strong>' + (a ? tok(a.tokens) : '…') + '</strong></div>';
            if (a && (a.shares > 0n || a.staked > 0n)) w += '<div class="ds-kv"><span>🌊 ' + t('yourShare') + '</span><span>' + sharePct(a.shares + a.staked) + '</span></div>';
            if (a && a.debt > 0n) w += '<div class="ds-kv"><span>🏦 ' + t('debt') + '</span><span>' + tok(a.debt) + ' ' + sym() + '</span></div>';
            if (i.claimAmount > 0n) {
                w += a && a.claimed ? '<p class="ds-help ds-mt">🚰 ' + t('claimed') + '</p>' :
                    '<div class="ds-actions"><button type="button" class="btn btn-sm btn-blue" data-act="claim">🚰 ' + t('claimBtn', { t: tok(i.claimAmount, 2), s: sym() }) + '</button></div>';
            }
        }
        w += '<div class="ds-actions"><button type="button" class="btn btn-sm btn-ghost" data-act="watch">🦊 ' + t('addToken') + '</button></div>';
        setPart('fsMWallet', w);
        renderSwapPreview();
        K.setHtml($('fsChart'), chartSvg());
        K.setHtml($('fsK'), '<strong>' + t('kTitle') + '</strong> ' + t('kText', { x: eth(i.reserveEth), y: tok(i.reserveToken, 2), s: sym() }));
    }
    function sharePct(sh) {
        var i = S.info;
        if (!i || i.totalShares === 0n) return '-';
        return K.pct(Number(sh * 1000000n / i.totalShares) / 100, 2);
    }
    function chartSvg() {
        var pts = [];
        S.events.forEach(function (e) {
            if (e.name === 'LiquidityAdded' && !pts.length) pts.push(Number(e.args.eth) / Number(e.args.tokens));
            if (e.name === 'Swap') pts.push(Number(e.args.reserveEth) / Number(e.args.reserveToken));
        });
        if (pts.length < 2) return '<p class="ds-empty">' + t('chartEmpty') + '</p>';
        pts = pts.slice(-120);
        var W = 600, H = 180, P = 8;
        var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts);
        if (hi === lo) { hi = hi * 1.05; lo = lo * 0.95; }
        var xy = pts.map(function (p, k) {
            var x = P + (W - 2 * P) * k / (pts.length - 1), y = H - P - (H - 2 * P) * (p - lo) / (hi - lo);
            return x.toFixed(1) + ',' + y.toFixed(1);
        });
        var up = pts[pts.length - 1] >= pts[0];
        var fmt = function (v) { return Number(v.toPrecision(4)).toLocaleString(K.locale(), { maximumSignificantDigits: 4 }); };
        return '<div class="fs-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(t('chartTitle')) + '">' +
            '<polyline fill="none" stroke="var(--accent-' + (up ? 'green' : 'red') + ')" stroke-width="2.5" vector-effect="non-scaling-stroke" points="' + xy.join(' ') + '"/></svg>' +
            '<div class="fs-chart-axis"><span>' + t('chartLo', { p: fmt(lo) }) + '</span><span>' + t('chartNow', { p: fmt(pts[pts.length - 1]) }) + '</span><span>' + t('chartHi', { p: fmt(hi) }) + '</span></div></div>';
    }
    async function doSwap() {
        var r = swapCalc();
        if (!r || r.empty) return;
        if (r.err) { K.toast(r.err); return; }
        if (r.out === 0n) { K.toast(t('e_BadInput')); return; }
        if (r.buy) return K.call(t('swapLabel'), 'swapEthForTokens', [r.min], r.a);
        return K.call(t('swapLabel'), 'swapTokensForEth', [r.a, r.min]);
    }
    function swapMax() {
        if (!S.account) return K.connect(false);
        if (S.dir === 'buy') {
            var b = S.ethBal || 0n;
            K.val('fsSwapIn', b > GAS_KEEP ? ethers.formatEther(b - GAS_KEEP) : '0');
        } else {
            K.val('fsSwapIn', S.acc ? ethers.formatUnits(S.acc.tokens, 18) : '0');
        }
        renderSwapPreview();
    }

    // ------------------------------------------------------------------ pool + farm
    function buildPool() {
        $('fsP-pool').innerHTML =
            '<div class="card"><div class="card-title">🌊 ' + t('poolTitle') + '</div><p class="ds-help">' + t('poolText') + '</p><div id="fsPPos"></div></div>' +
            '<div class="ds-grid2">' +
            '<div class="card"><div class="card-title">➕ ' + t('addTitle') + '</div>' +
            K.field('fsAddEth', t('addEth'), '<input id="fsAddEth" type="text" inputmode="decimal" class="form-input form-input-sm" placeholder="0,1">') +
            '<div id="fsAddNeed" class="ds-help"></div>' +
            '<button type="button" class="btn btn-blue btn-full" data-act="add-liq">' + t('addBtn') + '</button></div>' +
            '<div class="card"><div class="card-title">➖ ' + t('removeTitle') + '</div><div id="fsRemove"></div></div></div>' +
            '<div class="card"><div class="card-title">🌾 ' + t('farmTitle') + '</div><div id="fsFarm"></div></div>';
    }
    function renderPool() {
        var i = S.info, a = S.acc;
        if (!i) { setPart('fsPPos', loadingHtml()); return; }
        var s = sym(), mine = a ? a.shares + a.staked : 0n;
        var pos = '<div class="te-metrics">' +
            K.metric(t('pool'), eth(i.reserveEth) + ' ETH<div class="ds-muted fs-sub">' + tok(i.reserveToken, 2) + ' ' + s + '</div>', 'blue') +
            K.metric(t('yourShare'), a ? sharePct(mine) : '-', 'purple') +
            K.metric(t('underlying'), a && i.totalShares > 0n ? eth(mine * i.reserveEth / i.totalShares) + ' ETH<div class="ds-muted fs-sub">' + tok(mine * i.reserveToken / i.totalShares, 2) + ' ' + s + '</div>' : '-', 'green') +
            K.metric(t('staked'), a ? sharePct(a.staked) : '-', 'orange') + '</div>';
        setPart('fsPPos', pos);
        renderAddNeed();
        var rm = '';
        if (!a || a.shares === 0n) rm = '<p class="ds-empty">' + t('noShares') + '</p>';
        else {
            rm = '<div class="ds-actions">' + [25, 50, 75, 100].map(function (p) {
                return '<button type="button" class="btn btn-sm btn-ghost" data-act="rm-liq" data-p="' + p + '">' + t('removeBtn', { p: K.pct(p * 100, 0) }) + '</button>';
            }).join('') + '</div>';
            var all = a.shares;
            rm += '<p class="ds-help">' + t('removeGet', { p: K.pct(10000, 0), e: eth(all * i.reserveEth / i.totalShares), t: tok(all * i.reserveToken / i.totalShares, 2), s: s }) + '</p>';
        }
        setPart('fsRemove', rm);
        var fm = '';
        if (i.rewardPerSec === 0n) fm = '<p class="ds-empty">' + t('farmOff') + '</p>';
        else {
            fm = '<p class="ds-help">' + t('farmText', { r: tok(i.rewardPerSec), s: s }) + '</p>';
            if (a) {
                fm += '<div class="ds-kv"><span>' + t('staked') + '</span><span>' + sharePct(a.staked) + '</span></div>' +
                    '<div class="ds-kv"><span>' + t('pending') + '</span><strong id="fsPending">' + tok(pendingNow(), 4) + ' ' + s + '</strong></div>' +
                    '<div class="ds-actions">' +
                    '<button type="button" class="btn btn-sm btn-green" data-act="stake"' + (a.shares === 0n ? ' disabled' : '') + '>🌾 ' + t('stakeAll') + '</button>' +
                    '<button type="button" class="btn btn-sm btn-ghost" data-act="unstake"' + (a.staked === 0n ? ' disabled' : '') + '>' + t('unstakeAll') + '</button>' +
                    '<button type="button" class="btn btn-sm btn-orange" data-act="harvest">🌻 ' + t('harvest') + '</button></div>';
            }
        }
        setPart('fsFarm', fm);
    }
    function addCalc() {
        var i = S.info;
        var raw = $('fsAddEth') ? $('fsAddEth').value : '';
        if (!i || !String(raw).trim()) return null;
        var v = K.parseAmt(raw, false);
        if (v == null) return { err: t('errAmount', { a: esc(raw) }) };
        var need = v * i.reserveToken / i.reserveEth + 1n;
        return { v: v, need: need, max: need + need / 100n + 1n };
    }
    function renderAddNeed() {
        var el = $('fsAddNeed');
        if (!el) return;
        var r = addCalc();
        if (!r) { K.setHtml(el, S.acc && S.acc.tokens === 0n ? t('addNoTok') : ''); return; }
        if (r.err) { K.setHtml(el, '<span class="fs-bad">' + r.err + '</span>'); return; }
        var bal = S.acc ? S.acc.tokens : 0n;
        K.setHtml(el, '<span class="' + (bal < r.need ? 'fs-bad' : '') + '">' + t('addNeed', { t: tok(r.need), s: sym(), b: tok(bal) }) + '</span>');
    }
    function pendingNow() {
        var i = S.info, a = S.acc;
        if (!i || !a) return 0n;
        if (a.staked === 0n || i.totalStaked === 0n) return a.pendingReward;
        var dt = BigInt(Math.max(0, Math.floor((Date.now() - S.readAt) / 1000)));
        return a.pendingReward + dt * i.rewardPerSec * a.staked / i.totalStaked;
    }
    function tick() {
        var el = $('fsPending');
        if (el && S.tab === 'pool') el.textContent = K.unesc(tok(pendingNow(), 4) + ' ' + sym());
    }

    // ------------------------------------------------------------------ lending
    function buildLend() {
        var row = function (id, label, act, btn, extra, cls) {
            return '<div class="form-group"><label class="form-label" for="' + id + '">' + label + '</label><div class="ds-inline">' +
                '<input id="' + id + '" type="text" inputmode="decimal" class="form-input form-input-sm" placeholder="0">' + (extra || '') +
                '<button type="button" class="btn btn-sm ' + (cls || 'btn-blue') + '" data-act="' + act + '">' + btn + '</button></div></div>';
        };
        $('fsP-lend').innerHTML =
            '<div class="card"><div class="card-title">🏦 <span id="fsLTitle"></span></div><p class="ds-help" id="fsLText"></p><div id="fsVault"></div></div>' +
            '<div class="ds-grid2"><div class="card">' +
            row('fsDep', t('deposit') + ' (ETH)', 'deposit', '📥 ' + t('deposit'), '', 'btn-blue') +
            row('fsWd', t('withdraw') + ' (ETH)', 'withdraw', '📤 ' + t('withdraw'), '<button type="button" class="btn btn-sm btn-ghost" data-act="wd-max">' + t('max') + '</button>', 'btn-ghost') +
            '</div><div class="card">' +
            row('fsBor', t('borrow'), 'borrow', '💸 ' + t('borrow'), '<button type="button" class="btn btn-sm btn-ghost" data-act="bor-max">' + t('safeMax') + '</button>', 'btn-orange') +
            row('fsRep', t('repay'), 'repay', '✅ ' + t('repay'), '<button type="button" class="btn btn-sm btn-ghost" data-act="repay-all">' + t('repayAll') + '</button>', 'btn-green') +
            '<div id="fsCanBorrow" class="ds-help"></div></div></div>' +
            '<div class="card"><div class="card-title">⚖️ ' + t('vaultsTitle') + '</div><p class="ds-help" id="fsVText"></p><div id="fsVaults"></div></div>';
    }
    function safeBorrow() {
        var a = S.acc;
        if (!a || a.maxBorrow <= a.debt) return 0n;
        return (a.maxBorrow - a.debt) * 99n / 100n;
    }
    function maxWithdraw() {
        var i = S.info, a = S.acc;
        if (!i || !a) return 0n;
        if (a.debt === 0n) return a.collateral;
        // keep enough collateral for the debt at the borrow limit, plus 1 % for interest
        var keep = a.debt * 10000n * i.reserveEth / (i.reserveToken * BigInt(i.maxLtvBps));
        keep = keep + keep / 100n + 1n;
        return a.collateral > keep ? a.collateral - keep : 0n;
    }
    function renderLend() {
        var i = S.info, a = S.acc;
        $('fsLTitle').textContent = t('lendTitle');
        if (!i) { setPart('fsVault', loadingHtml()); return; }
        var s = sym();
        K.setHtml($('fsLText'), t('lendText', { s: s }) + ' ' + (i.borrowRatePerSec > 0n ? t('rateLine', { m: pctMin(i.borrowRatePerSec) }) + '.' : t('noRate')) + '<br>⚠️ ' + t('oracleNote'));
        var v = '';
        if (!S.account) v = '<p class="ds-help">' + t('needWallet') + '</p>';
        else if (a) {
            var hb = a.healthBps >= 2n ** 255n ? null : Number(a.healthBps) / 10000;
            var cls = hb == null || hb >= 1.5 ? 'ok' : hb >= 1.1 ? 'warn' : 'bad';
            var width = hb == null ? 100 : Math.max(2, Math.min(100, hb / 2 * 100));
            v = '<div class="te-metrics">' +
                K.metric(t('collateral'), eth(a.collateral) + ' ETH', 'blue') +
                K.metric(t('debt'), tok(a.debt) + ' ' + s, 'orange') +
                K.metric(t('limit'), tok(a.maxBorrow, 2) + ' ' + s, 'purple') +
                K.metric(t('health'), hb == null ? t('noDebt') : healthText(a.healthBps), hb == null || hb >= 1.5 ? 'green' : hb >= 1.1 ? 'orange' : 'red') + '</div>' +
                '<div class="fs-health ' + cls + '"><div class="fs-health-fill" style="width:' + width.toFixed(1) + '%"></div><div class="fs-health-line"></div></div>' +
                '<p class="ds-help">' + t('healthHelp') + '</p>';
            if (a.debt > 0n && a.collateral > 0n) {
                // token price (ETH per token) at which debt hits the threshold: collateral × thr / (debt × 10000)
                var lp = a.collateral * BigInt(i.liqThresholdBps) * WAD / (a.debt * 10000n);
                v += '<p class="ds-help">📉 <strong>' + t('liqPrice') + ':</strong> ' + t('liqPriceText', { s: s, p: eth(lp, 8), n: eth(priceWei(i), 8) }) + '</p>';
            }
        }
        setPart('fsVault', v);
        K.setHtml($('fsCanBorrow'), a ? t('canBorrow', { t: tok(safeBorrow(), 2), s: s }) : '');
        K.setHtml($('fsVText'), t('vaultsText', { s: s, b: K.fmtNum(i.liqBonusBps / 100, 2) }));
        var list = S.vaults.filter(function (x) { return x.collateral > 0n || x.debt > 0n; });
        list.sort(function (x, y) { return x.healthBps < y.healthBps ? -1 : x.healthBps > y.healthBps ? 1 : 0; });
        var h;
        if (!list.length) h = '<p class="ds-empty">' + t('noVaults') + '</p>';
        else {
            h = '<div class="table-wrap"><table class="ds-table"><thead><tr><th>' + t('owner') + '</th><th class="r">' + t('collateral') + '</th><th class="r">' + t('debt') + '</th><th class="r">' + t('health') + '</th><th></th></tr></thead><tbody>' +
                list.slice(0, 50).map(function (x) {
                    var risky = x.debt > 0n && x.healthBps < 10000n;
                    return '<tr class="' + (risky ? 'fs-risky' : '') + '"><td>' + K.addrHtml(x.owner) + '</td><td class="r">' + eth(x.collateral) + ' ETH</td><td class="r">' + tok(x.debt, 2) + ' ' + s + '</td>' +
                        '<td class="r"><span class="' + (risky ? 'fs-bad' : x.healthBps < 11000n ? 'fs-warn' : '') + '">' + (x.debt > 0n ? healthText(x.healthBps) : '∞') + '</span></td>' +
                        '<td>' + (risky && !K.same(x.owner, S.account) ? '<button type="button" class="btn btn-sm btn-red" data-act="liquidate" data-val="' + esc(x.owner) + '">⚠️ ' + t('liquidate') + '</button>' :
                            '<span class="ds-muted">' + (risky ? t('atRisk') : t('safe')) + '</span>') + '</td></tr>';
                }).join('') + '</tbody></table></div>';
        }
        setPart('fsVaults', h);
    }

    // ------------------------------------------------------------------ events
    function evText(e) {
        var a = e.args, s = sym();
        switch (e.name) {
            case 'MarketCreated': return t('evCreated', { a: K.addrHtml(a.creator), n: esc(a.name), s: esc(a.symbol) });
            case 'LiquidityAdded': return t('evAdd', { a: K.addrHtml(a.provider), e: eth(a.eth), t: tok(a.tokens, 2), s: s });
            case 'LiquidityRemoved': return t('evRemove', { a: K.addrHtml(a.provider), e: eth(a.eth), t: tok(a.tokens, 2), s: s });
            case 'Swap': return a.ethIn ? t('evBuy', { a: K.addrHtml(a.trader), e: eth(a.amountIn), t: tok(a.amountOut, 2), s: s }) :
                t('evSell', { a: K.addrHtml(a.trader), t: tok(a.amountIn, 2), e: eth(a.amountOut), s: s });
            case 'Claimed': return t('evClaim', { a: K.addrHtml(a.user), t: tok(a.amount, 2), s: s });
            case 'Deposited': return t('evDeposit', { a: K.addrHtml(a.user), e: eth(a.eth) });
            case 'Withdrawn': return t('evWithdraw', { a: K.addrHtml(a.user), e: eth(a.eth) });
            case 'Borrowed': return t('evBorrow', { a: K.addrHtml(a.user), t: tok(a.amount, 2), s: s });
            case 'Repaid': return t('evRepay', { a: K.addrHtml(a.user), t: tok(a.amount, 2), s: s });
            case 'Liquidated': return t('evLiq', { l: K.addrHtml(a.liquidator), u: K.addrHtml(a.user), t: tok(a.repaid, 2), s: s, e: eth(a.seizedEth) });
            case 'Staked': return t('evStake', { a: K.addrHtml(a.user) });
            case 'Unstaked': return t('evUnstake', { a: K.addrHtml(a.user) });
            case 'Harvested': return t('evHarvest', { a: K.addrHtml(a.user), t: tok(a.amount), s: s });
            case 'Transfer': return t('evTransfer', { f: K.addrHtml(a.from), to: K.addrHtml(a.to), t: tok(a.value, 2), s: s });
            default: return esc(e.name);
        }
    }
    function shownEvent(e) {
        if (e.name === 'Approval') return false;
        if (e.name !== 'Transfer') return true;
        // only wallet-to-wallet transfers: mints, burns and pool moves are told by the other events
        var a = e.args;
        return a.from !== K.ZERO && a.to !== K.ZERO && !K.same(a.from, S.addr) && !K.same(a.to, S.addr);
    }
    function renderEvents() {
        var el = $('fsP-events');
        if (!el) return;
        var list = S.events.filter(shownEvent).slice(-200).reverse();
        K.setHtml(el, '<div class="card"><div class="card-title">📜 ' + t('tab_events').replace(/^\S+\s/, '') + '</div>' + (list.length ? '<div class="ds-events">' + list.map(function (e) {
            return '<div class="ds-ev"><span class="ds-ev-icon">' + (EV_ICON[e.name] || '•') + '</span><span class="ds-ev-text">' + evText(e) + '</span>' +
                '<span class="ds-ev-meta">#' + K.fmtInt(e.block) + ' ' + K.txLink(e.tx) + '</span></div>';
        }).join('') + '</div>' : '<p class="ds-empty">' + t('evNone') + '</p>') + '</div>');
    }

    // ------------------------------------------------------------------ actions
    function amt(id, allowZero) {
        var raw = $(id) ? $(id).value : '';
        var v = K.parseAmt(raw, allowZero);
        if (v == null) K.toast(t('errAmount', { a: esc(raw) }));
        return v;
    }
    async function onAction(act, el) {
        switch (act) {
            case 'tab': showTab(el.getAttribute('data-tab')); return;
            case 'tpl': applyTemplate(el.getAttribute('data-key')); return;
            case 'deploy': return deploy();
            case 'open': return openMarket(el.getAttribute('data-val') || ($('fsFindAddr') && $('fsFindAddr').value));
            case 'forget': K.forget(el.getAttribute('data-val')); renderFind(); return;
            case 'scan': return scan();
            case 'close-market': closeMarket(); return;
            case 'dir': setDir(el.getAttribute('data-d')); return;
            case 'swap-max': return swapMax();
            case 'swap': return doSwap();
            case 'claim': return K.call(t('claimLabel'), 'claim', []);
            case 'watch': {
                if (!S.info) return;
                var ok = await K.watchAsset({ type: 'ERC20', options: { address: S.addr, symbol: S.info.symbol, decimals: 18 } });
                if (ok) K.toast(t('tokenAdded'));
                return;
            }
            case 'send': {
                var to = K.normAddr($('fsSendTo').value);
                if (!to) { K.toast(t('badAddr')); return; }
                var v = amt('fsSendAmt', false);
                if (v == null) return;
                var rc = await K.call(t('sendLabel'), 'transfer', [to, v]);
                if (rc) { K.val('fsSendTo', ''); K.val('fsSendAmt', ''); }
                return;
            }
            case 'add-liq': {
                var r = addCalc();
                if (!r) return;
                if (r.err) { K.toast(r.err); return; }
                return K.call(t('addLabel'), 'addLiquidity', [r.max], r.v);
            }
            case 'rm-liq': {
                var i = S.info, a = S.acc;
                if (!i || !a || a.shares === 0n) return;
                var p = BigInt(el.getAttribute('data-p'));
                var sh = p === 100n ? a.shares : a.shares * p / 100n;
                if (sh === 0n) return;
                var minE = sh * i.reserveEth / i.totalShares * 99n / 100n, minT = sh * i.reserveToken / i.totalShares * 99n / 100n;
                return K.call(t('removeLabel'), 'removeLiquidity', [sh, minE, minT]);
            }
            case 'stake': return S.acc && S.acc.shares > 0n ? K.call(t('stakeLabel'), 'stake', [S.acc.shares]) : undefined;
            case 'unstake': return S.acc && S.acc.staked > 0n ? K.call(t('unstakeLabel'), 'unstake', [S.acc.staked]) : undefined;
            case 'harvest': return K.call(t('harvestLabel'), 'harvest', []);
            case 'deposit': { var d = amt('fsDep', false); if (d != null) { var rd = await K.call(t('depositLabel'), 'deposit', [], d); if (rd) K.val('fsDep', ''); } return; }
            case 'withdraw': { var w = amt('fsWd', false); if (w != null) { var rw = await K.call(t('withdrawLabel'), 'withdraw', [w]); if (rw) K.val('fsWd', ''); } return; }
            case 'wd-max': K.val('fsWd', ethers.formatEther(maxWithdraw())); return;
            case 'borrow': { var b = amt('fsBor', false); if (b != null) { var rb = await K.call(t('borrowLabel'), 'borrow', [b]); if (rb) K.val('fsBor', ''); } return; }
            case 'bor-max': K.val('fsBor', ethers.formatUnits(safeBorrow(), 18)); return;
            case 'repay': { var rp = amt('fsRep', false); if (rp != null) { var rr = await K.call(t('repayLabel'), 'repay', [rp]); if (rr) K.val('fsRep', ''); } return; }
            case 'repay-all': return K.call(t('repayLabel'), 'repay', [ethers.MaxUint256]);
            case 'liquidate': {
                var user = el.getAttribute('data-val');
                var vt = S.vaults.filter(function (x) { return K.same(x.owner, user); })[0];
                if (!vt) return;
                var mine = S.acc ? S.acc.tokens : 0n;
                if (mine === 0n) { K.toast(t('needTokens', { s: sym() })); return; }
                // the contract takes only what the collateral covers
                return K.call(t('liqLabel'), 'liquidate', [user, mine < vt.debt ? mine : vt.debt]);
            }
        }
    }
    function onInput(e) {
        var tg = e.target;
        if (!tg || !tg.closest) return;
        if (tg.closest('#fsP-create')) renderCreateSummary();
        if (tg.id === 'fsSwapIn') renderSwapPreview();
        if (tg.id === 'fsAddEth') renderAddNeed();
    }
    function onKey(e) {
        if (e.key === 'Enter' && e.target && e.target.id === 'fsFindAddr') { e.preventDefault(); openMarket(e.target.value); }
    }

    // ------------------------------------------------------------------ start
    var booted = false;
    function init() {
        if (!K.start()) return false;
        if (!booted) {
            booted = true;
            var h = K.hashAddr(), last = K.getLast();
            if (h) openMarket(h);
            else if (last) openMarket(last, true);
        }
        return true;
    }
    window.DefiStudio = {
        init: init,
        show: function () { if (init()) K.refresh(true); },
        open: function (a) { init(); return openMarket(a); },
        state: S
    };
    K.routeHash('defi', function () { if (typeof window.setDefiMode === 'function') window.setDefiMode('studio'); }, openMarket);
})();
