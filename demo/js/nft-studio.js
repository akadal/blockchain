/* ========================================
   NFT Studio: real NFT collections on Akadal Chain
   Deploys and runs AkadalNFT (demo/contracts/AkadalNFT.sol, compiled into
   js/nft-contract.js by demo/build_studios.js) through MetaMask.
   Images and metadata live on the chain as data: URIs; nothing goes to IPFS.
   ======================================== */
(function () {
    'use strict';

    var ART = window.AKADAL_NFT_ARTIFACT;
    var TABS = ['create', 'find', 'gallery', 'mint', 'events'];
    var COL_TABS = ['gallery', 'mint', 'events'];
    var PAGE = 48;            // tokens shown per "show more"
    var BATCH = 100;          // addresses per mintBatch transaction
    var MAX_URI = 48000;      // contract limit for one tokenURI (MAX_URI_BYTES)
    var EV_ICON = { CollectionCreated: '🖼️', Mint: '✨', Transfer: '🔁', Listed: '🏷️', Unlisted: '↩️', Sold: '💰', Redeemed: '🎟️' };

    // Templates: what a collection is for and how its rules are set.
    var TPL = [
        {
            key: 'sanat', icon: '🎨', publicMint: false, price: '0', limit: 0, supply: 0, transferable: true, royalty: 5,
            emoji: '🎨', colors: ['#7c3aed', '#ec4899'],
            tr: { title: 'Dijital sanat', badge: 'Pazar + telif', short: 'Sanatçı basar ve satar; eser her el değiştirdiğinde telif alır.',
                name: 'Kampüs Sanat Koleksiyonu', symbol: 'SANAT', desc: 'Sınıfın dijital sanat eserleri.',
                attrs: [['Sanatçı', ''], ['Teknik', 'Dijital çizim']],
                real: 'Sanatçılar eserlerini NFT olarak satar; ikinci el satışlarda telif payı alır (ERC-2981).',
                tryIt: 'Kurucu bir eser basıp öğrenciye satsın, öğrenci daha pahalıya başkasına satsın: telifin kurucuya gittiğini olaylarda görün.' },
            en: { title: 'Digital art', badge: 'Market + royalty', short: 'The artist mints and sells; every resale pays a royalty.',
                name: 'Campus Art Collection', symbol: 'ART', desc: 'Digital artworks of the class.',
                attrs: [['Artist', ''], ['Medium', 'Digital drawing']],
                real: 'Artists sell works as NFTs and earn a royalty on resales (ERC-2981).',
                tryIt: 'The creator mints a piece and sells it to a student, who resells it higher: the events show the royalty reaching the creator.' }
        },
        {
            key: 'bilet', icon: '🎟️', publicMint: true, price: '0.01', limit: 2, supply: 50, transferable: true, royalty: 10,
            emoji: '🎟️', colors: ['#0ea5e9', '#22c55e'], redeem: true,
            tr: { title: 'Etkinlik bileti', badge: 'Sınırlı arz', short: '50 bilet, kişi başı en çok 2; kapıda "kullanıldı" işaretlenir.',
                name: 'Bahar Şenliği Bileti', symbol: 'BILET', desc: 'Her NFT bir giriş hakkıdır.',
                attrs: [['Etkinlik', 'Bahar Şenliği'], ['Tarih', '15 Mayıs'], ['Kapı', 'A']],
                real: 'Bilet NFT ile sahte bilet basılamaz, karaborsa satışlardan organizatör pay alır.',
                tryIt: 'Öğrenciler bilet alsın, kurucu birini "kullanıldı" işaretlesin; o bilet satışa çıkarılsa bile alan kişi kullanılmış olduğunu görür.' },
            en: { title: 'Event ticket', badge: 'Limited supply', short: '50 tickets, at most 2 per wallet; marked "used" at the door.',
                name: 'Spring Festival Ticket', symbol: 'TICKET', desc: 'Each NFT is one admission.',
                attrs: [['Event', 'Spring Festival'], ['Date', 'May 15'], ['Gate', 'A']],
                real: 'Ticket NFTs cannot be forged and the organizer earns a share of resales.',
                tryIt: 'Students buy tickets, the creator marks one as used; even if it is put on sale, a buyer can see it was used.' }
        },
        {
            key: 'sertifika', icon: '🎓', publicMint: false, price: '0', limit: 0, supply: 0, transferable: false, royalty: 0,
            emoji: '🎓', colors: ['#1e3a8a', '#0ea5e9'],
            tr: { title: 'Sertifika / diploma', badge: 'Devredilemez', short: 'Yalnız kurum basar, kimseye devredilemez (soulbound).',
                name: 'Blokzincir Dersi Sertifikası', symbol: 'SERT', desc: 'Dersi tamamlayanlara verilir.',
                attrs: [['Öğrenci', ''], ['Ders', 'Blokzincir Teknolojileri'], ['Dönem', '2025-2026 Güz']],
                real: 'Üniversiteler diplomayı zincire yazınca işveren sahteliğini tek tıkla kontrol eder.',
                tryIt: 'Kurucu toplu basımla tüm sınıfa sertifika versin; bir öğrenci sertifikasını başkasına göndermeyi denesin.' },
            en: { title: 'Certificate / diploma', badge: 'Soulbound', short: 'Only the institution mints; tokens can never be transferred.',
                name: 'Blockchain Course Certificate', symbol: 'CERT', desc: 'Given to everyone who completes the course.',
                attrs: [['Student', ''], ['Course', 'Blockchain Technologies'], ['Term', '2025-2026 Fall']],
                real: 'When a university writes diplomas on chain, an employer verifies them in one click.',
                tryIt: 'The creator gives the whole class a certificate with a batch mint; a student tries to send theirs to someone else.' }
        },
        {
            key: 'rozet', icon: '🏅', publicMint: true, price: '0', limit: 1, supply: 0, transferable: false, royalty: 0,
            emoji: '🏅', colors: ['#f59e0b', '#ef4444'],
            tr: { title: 'Katılım rozeti', badge: 'Herkese bir', short: 'Derse gelen herkes ücretsiz bir rozet basar (POAP).',
                name: 'DAO Dersi Katılım Rozeti', symbol: 'ROZET', desc: 'Bu derse katıldığımın kanıtı.',
                attrs: [['Ders', 'DAO'], ['Tarih', '']],
                real: 'POAP rozetleri bir etkinliğe katılımı kanıtlar; topluluklar bunlarla üyelik ve oy hakkı verir.',
                tryIt: 'Paylaşım bağlantısını sınıfa gönderin; herkes rozetini bassın, ikinci kez basmayı denesin.' },
            en: { title: 'Attendance badge', badge: 'One each', short: 'Everyone who attends mints one free badge (POAP).',
                name: 'DAO Class Attendance Badge', symbol: 'BADGE', desc: 'Proof that I attended this class.',
                attrs: [['Class', 'DAO'], ['Date', '']],
                real: 'POAP badges prove attendance; communities use them for membership and voting rights.',
                tryIt: 'Send the share link to the class; everyone mints a badge and tries to mint a second one.' }
        },
        {
            key: 'oyun', icon: '⚔️', publicMint: true, price: '0', limit: 3, supply: 0, transferable: true, royalty: 3,
            emoji: '⚔️', colors: ['#16a34a', '#0f766e'],
            tr: { title: 'Oyun eşyaları', badge: 'Takas', short: 'Oyuncular eşya basar, birbirine satar; oyun her satıştan pay alır.',
                name: 'Zindan Eşyaları', symbol: 'ESYA', desc: 'Oyundaki eşyalar oyuncuların malıdır.',
                attrs: [['Tür', 'Kılıç'], ['Güç', '42'], ['Nadirlik', 'Nadir']],
                real: 'Oyun içi eşya NFT olursa oyuncu onu oyunun dışında da satabilir.',
                tryIt: 'Herkes eşya bassın ve nitelikleri değiştirsin; nadir eşyalar pazarda nasıl fiyatlanıyor, görün.' },
            en: { title: 'Game items', badge: 'Trading', short: 'Players mint items and trade them; the game earns on each sale.',
                name: 'Dungeon Items', symbol: 'ITEM', desc: 'In-game items belong to the players.',
                attrs: [['Type', 'Sword'], ['Power', '42'], ['Rarity', 'Rare']],
                real: 'When in-game items are NFTs, players can sell them outside the game.',
                tryIt: 'Everyone mints items with different attributes; watch how rare ones are priced on the market.' }
        },
        {
            key: 'tapu', icon: '🏠', publicMint: false, price: '0', limit: 0, supply: 0, transferable: true, royalty: 0,
            emoji: '🏠', colors: ['#92400e', '#d97706'],
            tr: { title: 'Gerçek varlık (tapu)', badge: 'RWA', short: 'Kurum gayrimenkulü tokenleştirir; sahiplik zincirde el değiştirir.',
                name: 'Kampüs Tapu Kaydı', symbol: 'TAPU', desc: 'Her NFT bir taşınmazın sahiplik kaydıdır.',
                attrs: [['Varlık', 'Daire'], ['Konum', 'Beyazıt, İstanbul'], ['Değer', '5.000.000 TL'], ['Belge no', '']],
                real: 'Gerçek dünya varlıkları (RWA) tokenleştirilince satış ve devir dakikalar içinde, aracısız kaydedilir; hukuki bağ ayrıca kurulmalıdır.',
                tryIt: 'Kurucu bir tapu basıp öğrenciye satsın; satışın kaydı ve yeni sahip olaylarda görünür.' },
            en: { title: 'Real-world asset (deed)', badge: 'RWA', short: 'An institution tokenizes property; ownership moves on chain.',
                name: 'Campus Title Deeds', symbol: 'DEED', desc: 'Each NFT is the ownership record of a property.',
                attrs: [['Asset', 'Apartment'], ['Location', 'Beyazit, Istanbul'], ['Value', '5,000,000 TRY'], ['Deed no', '']],
                real: 'Tokenized real-world assets (RWA) change hands in minutes without middlemen; the legal link must be set up separately.',
                tryIt: 'The creator mints a deed and sells it to a student; the sale and the new owner show up in the events.' }
        },
        {
            key: 'uyelik', icon: '💳', publicMint: true, price: '0.05', limit: 1, supply: 100, transferable: true, royalty: 5,
            emoji: '💳', colors: ['#111827', '#6b7280'], redeem: true,
            tr: { title: 'Üyelik kartı', badge: 'Erişim', short: '100 kart, kişi başı bir; kartı olan kapalı içeriğe girer.',
                name: 'Kulüp Üyeliği', symbol: 'UYE', desc: 'Kart sahibi kulübün etkinliklerine katılır.',
                attrs: [['Seviye', 'Altın']],
                real: 'Token kapılı topluluklar (token-gated) içeriğe girişi NFT sahipliğine bağlar.',
                tryIt: 'Kartlar satılıp el değiştirince üyeliğin de el değiştirdiğini gösterin.' },
            en: { title: 'Membership card', badge: 'Access', short: '100 cards, one per wallet; holders get into members-only content.',
                name: 'Club Membership', symbol: 'MEMBER', desc: 'Card holders join the club events.',
                attrs: [['Tier', 'Gold']],
                real: 'Token-gated communities tie access to NFT ownership.',
                tryIt: 'Show that selling a card moves the membership too.' }
        },
        {
            key: 'bos', icon: '✨', publicMint: false, price: '0', limit: 0, supply: 0, transferable: true, royalty: 0,
            emoji: '✨', colors: ['#334155', '#64748b'],
            tr: { title: 'Boş şablon', badge: 'Serbest', short: 'Kuralları kendiniz seçin.', name: 'Koleksiyonum', symbol: 'NFT', desc: '', attrs: [] },
            en: { title: 'Blank', badge: 'Free form', short: 'Pick every rule yourself.', name: 'My Collection', symbol: 'NFT', desc: '', attrs: [] }
        }
    ];

    var STR = {
        tr: {
            title: 'NFT Stüdyosu', notOurs: 'Bu adres bir NFT Stüdyosu koleksiyonu değil.', oldVersion: 'Bu koleksiyon eski bir sürümle kurulmuş, stüdyo açamıyor.',
            noMine: 'Henüz koleksiyon yok. Kur sekmesinden bir tane kurun ya da bir adres açın.',
            tab_create: '🏗️ Kur', tab_find: '🔎 Koleksiyon aç', tab_gallery: '🖼️ Galeri', tab_mint: '✨ Bas', tab_events: '📜 Olaylar',
            needCol: 'Önce bir koleksiyon açın ya da kurun.',
            step1: 'Örnek seçin', step2: 'Koleksiyon', step3: 'Kurallar', step4: 'Zincire yaz',
            colName: 'Koleksiyon adı', symbol: 'Sembol', description: 'Açıklama',
            mintWho: 'Kim basabilir?', mintCreator: 'Yalnız kurucu', mintCreatorD: 'Kurucu basar ve dağıtır (sertifika, tapu, sanat).',
            mintPublic: 'Herkes', mintPublicD: 'Bağlantıyı alan herkes kendine basar (bilet, rozet, oyun).',
            price: 'Basım ücreti (ETH)', priceHelp: 'Kurucu dışındakiler öder, ücret kurucuya gider. 0 = ücretsiz.',
            limit: 'Cüzdan başına sınır', limitHelp: '0 = sınırsız.', supply: 'Toplam arz', supplyHelp: '0 = sınırsız.',
            transferable: 'NFT\'ler devredilebilir ve satılabilir', transferableOff: 'İşaretsizse devredilemez (soulbound): basıldığı adreste kalır.',
            royalty: 'Satış telifi (%)', royaltyHelp: 'Pazardaki her satıştan kurucuya giden pay, en çok %20.',
            deploy: 'Koleksiyonu zincirde kur', deployLabel: 'Koleksiyon kurulumu', deployedAddr: 'Adres: {a}',
            sumMint0: 'Yalnız kurucu basabilir.', sumMint1: 'Herkes basabilir.', sumFree: 'Basım ücretsiz.', sumPrice: 'Basım ücreti {p} ETH, kurucuya gider.',
            sumLimit: 'Bir cüzdan en çok {n} tane basabilir.', sumSupply: 'En çok {n} NFT basılabilir.', sumSupplyInf: 'Arz sınırı yok.',
            sumTrans: 'NFT\'ler devredilebilir, pazarda satılabilir.', sumSoul: 'NFT\'ler devredilemez ve satılamaz (soulbound).',
            sumRoyalty: 'Her satışta fiyatın {p} kadarı kurucuya telif olarak gider.', sumNoRoyalty: 'Satışlarda telif yok.',
            errName: 'Koleksiyon adı 1-64 karakter olmalı.', errSymbol: 'Sembol 1-11 karakter olmalı.', errPrice: 'Basım ücreti okunamadı.',
            errRoyalty: 'Telif 0 ile 20 arasında olmalı.', errInt: '{f} tam sayı olmalı.',
            findTitle: 'Adres ya da bağlantı ile aç', chainCols: 'Zincirdeki koleksiyonlar', noChainCols: 'Zincirde henüz koleksiyon yok.',
            minted: 'Basılan', owners: 'Sahip', forSale: 'Satışta', volume: 'Satış hacmi', royaltyM: 'Telif',
            fAll: 'Tümü', fMine: 'Benimkiler', fSale: 'Satışta', more: 'Daha fazla göster',
            noTokens: 'Bu koleksiyonda henüz NFT yok. Bas sekmesinden ilkini basın.', noMatch: 'Bu filtreye uyan NFT yok.',
            used: 'Kullanıldı', owner: 'Sahibi', minter: 'Basan', statusSale: 'Satışta: {p} ETH',
            send: 'Gönder', sendTo: 'Alıcı adresi', sendLabel: 'NFT gönderimi', list: 'Satışa çıkar', listPrice: 'Fiyat (ETH)', listLabel: 'Satışa çıkarma',
            unlist: 'Satıştan kaldır', unlistLabel: 'Satıştan kaldırma', buy: '{p} ETH\'ye satın al', buyLabel: 'Satın alma',
            redeem: 'Kullanıldı olarak işaretle', redeemHelp: 'Bilet kapıda okutulmuş gibi. Geri alınamaz.', redeemLabel: 'Kullanım kaydı',
            addNft: 'MetaMask\'a ekle', nftAdded: 'NFT MetaMask\'a eklendi.', raw: 'Zincirde ne yazıyor?', rawHelp: 'tokenURI çağrısının döndürdüğü veri: görsel ve nitelikler sözleşmenin içinde saklanıyor.',
            soulNote: 'Bu koleksiyon devredilemez: NFT basıldığı adreste kalır, satılamaz.',
            royaltyNote: 'Satılırsa fiyatın {p} kadarı kurucuya telif olarak gider.', close: 'Kapat',
            mintTitle: 'Yeni NFT', nftName: 'Ad', nftDesc: 'Açıklama', image: 'Görsel', imgCard: 'Kart çiz', imgUpload: 'Görsel yükle',
            emoji: 'Simge', color1: 'Renk 1', color2: 'Renk 2', subtitle: 'Alt yazı', upload: 'Dosya seç', uploadHelp: 'Görsel 320 piksele küçültülüp zincire yazılır.',
            attrs: 'Nitelikler', attrKey: 'Ad', attrVal: 'Değer', addAttr: '+ Nitelik', to: 'Kime', me: 'Ben',
            mintBtn: 'NFT bas', mintLabel: 'NFT basımı', preview: 'Önizleme', dataSize: 'Zincire yazılacak veri: {n}',
            mintFee: 'Basım ücreti: {p} ETH (kurucuya gider).', mintFree: 'Basım ücretsiz.', mintLeft: 'Bu cüzdan {m}/{n} bastı.',
            cantMint: 'Bu koleksiyonda yalnız kurucu basabilir. Kurucu size basabilir ya da pazardan satın alabilirsiniz.',
            soldOut: 'Arz doldu: {n} NFT basıldı, yenisi basılamaz.', limitReached: 'Bu cüzdan basım sınırına ulaştı ({n}).',
            batchTitle: 'Toplu basım (kurucu)', batchHelp: 'Her satıra bir adres. Yukarıdaki tasarımın aynısı her adrese basılır (en çok 100 adres bir işlemde).',
            batchBtn: 'Hepsine bas', batchLabel: 'Toplu basım ({n} adres)', batchNone: 'Geçerli adres yok.', batchBad: 'Okunamayan satırlar: {l}',
            errNftName: 'Ad boş olamaz (en çok 80 karakter).', errTooBig: 'Veri çok büyük ({n}); daha küçük bir görsel seçin.', errImage: 'Önce bir görsel seçin.',
            errColor: 'Renk #rrggbb biçiminde olmalı.',
            evCreated: '{a} koleksiyonu kurdu: {n}', evMint: '#{id} basıldı → {to}', evTransfer: '#{id}: {from} → {to}',
            evListed: '{a} #{id} satışa çıkardı: {p} ETH', evUnlisted: '#{id} satıştan kalktı', evSold: '#{id} satıldı: {from} → {to}, {p} ETH (telif {r} ETH)',
            evRedeemed: '#{id} kullanıldı olarak işaretlendi (sahibi {a})',
            e_MintClosed: 'Bu koleksiyonda yalnız kurucu basabilir.', e_SoldOut: 'Arz doldu, yeni NFT basılamaz.', e_WrongPayment: 'Gönderilen ETH fiyatla aynı değil. Sayfa tazelendi, tekrar deneyin.',
            e_WalletLimit: 'Bu cüzdan basım sınırına ulaştı.', e_NotTransferable: 'Bu koleksiyon devredilemez (soulbound).', e_NotForSale: 'Bu NFT artık satışta değil.',
            e_OwnPurchase: 'Kendi NFT\'nizi satın alamazsınız.', e_NotOwner: 'Bu NFT sizin değil.', e_NotCreator: 'Bunu yalnız kurucu yapabilir.',
            e_AlreadyUsed: 'Bu NFT zaten kullanıldı olarak işaretli.', e_BadAddress: 'Adres geçersiz.', e_BadInput: 'Girilen değer kabul edilmedi.',
            e_NoToken: 'Böyle bir NFT yok.', e_UnsafeRecipient: 'Alıcı sözleşme NFT kabul etmiyor.', e_PaymentFailed: 'Ödeme alıcıya ulaşmadı.'
        },
        en: {
            title: 'NFT Studio', notOurs: 'This address is not an NFT Studio collection.', oldVersion: 'This collection was deployed with an older version the studio cannot open.',
            noMine: 'No collections yet. Create one on the Create tab or open an address.',
            tab_create: '🏗️ Create', tab_find: '🔎 Open collection', tab_gallery: '🖼️ Gallery', tab_mint: '✨ Mint', tab_events: '📜 Events',
            needCol: 'Open or create a collection first.',
            step1: 'Pick an example', step2: 'Collection', step3: 'Rules', step4: 'Write to the chain',
            colName: 'Collection name', symbol: 'Symbol', description: 'Description',
            mintWho: 'Who can mint?', mintCreator: 'Creator only', mintCreatorD: 'The creator mints and hands out (certificates, deeds, art).',
            mintPublic: 'Everyone', mintPublicD: 'Anyone with the link mints for themselves (tickets, badges, games).',
            price: 'Mint price (ETH)', priceHelp: 'Paid by everyone but the creator, the fee goes to the creator. 0 = free.',
            limit: 'Per-wallet limit', limitHelp: '0 = unlimited.', supply: 'Total supply', supplyHelp: '0 = unlimited.',
            transferable: 'NFTs can be transferred and sold', transferableOff: 'Unchecked means soulbound: tokens stay where they were minted.',
            royalty: 'Sale royalty (%)', royaltyHelp: 'The creator\'s cut of every marketplace sale, at most 20 %.',
            deploy: 'Deploy the collection', deployLabel: 'Collection deployment', deployedAddr: 'Address: {a}',
            sumMint0: 'Only the creator can mint.', sumMint1: 'Everyone can mint.', sumFree: 'Minting is free.', sumPrice: 'Minting costs {p} ETH, paid to the creator.',
            sumLimit: 'A wallet can mint at most {n}.', sumSupply: 'At most {n} NFTs can exist.', sumSupplyInf: 'No supply cap.',
            sumTrans: 'NFTs can be transferred and sold on the market.', sumSoul: 'NFTs cannot be transferred or sold (soulbound).',
            sumRoyalty: 'Every sale sends {p} of the price to the creator.', sumNoRoyalty: 'No royalty on sales.',
            errName: 'The collection name must be 1-64 characters.', errSymbol: 'The symbol must be 1-11 characters.', errPrice: 'Could not read the mint price.',
            errRoyalty: 'The royalty must be between 0 and 20.', errInt: '{f} must be a whole number.',
            findTitle: 'Open by address or link', chainCols: 'Collections on the chain', noChainCols: 'No collections on the chain yet.',
            minted: 'Minted', owners: 'Owners', forSale: 'For sale', volume: 'Sales volume', royaltyM: 'Royalty',
            fAll: 'All', fMine: 'Mine', fSale: 'For sale', more: 'Show more',
            noTokens: 'No NFTs in this collection yet. Mint the first one on the Mint tab.', noMatch: 'No NFT matches this filter.',
            used: 'Used', owner: 'Owner', minter: 'Minted by', statusSale: 'For sale: {p} ETH',
            send: 'Send', sendTo: 'Recipient address', sendLabel: 'NFT transfer', list: 'Put on sale', listPrice: 'Price (ETH)', listLabel: 'Listing',
            unlist: 'Take off sale', unlistLabel: 'Unlisting', buy: 'Buy for {p} ETH', buyLabel: 'Purchase',
            redeem: 'Mark as used', redeemHelp: 'Like scanning a ticket at the door. Cannot be undone.', redeemLabel: 'Redemption',
            addNft: 'Add to MetaMask', nftAdded: 'NFT added to MetaMask.', raw: 'What is on the chain?', rawHelp: 'What tokenURI returns: the image and attributes are stored inside the contract.',
            soulNote: 'This collection is soulbound: the NFT stays where it was minted and cannot be sold.',
            royaltyNote: 'If sold, {p} of the price goes to the creator as a royalty.', close: 'Close',
            mintTitle: 'New NFT', nftName: 'Name', nftDesc: 'Description', image: 'Image', imgCard: 'Draw a card', imgUpload: 'Upload an image',
            emoji: 'Symbol', color1: 'Color 1', color2: 'Color 2', subtitle: 'Subtitle', upload: 'Choose a file', uploadHelp: 'The image is shrunk to 320 pixels and stored on chain.',
            attrs: 'Attributes', attrKey: 'Name', attrVal: 'Value', addAttr: '+ Attribute', to: 'To', me: 'Me',
            mintBtn: 'Mint NFT', mintLabel: 'NFT mint', preview: 'Preview', dataSize: 'Data written to the chain: {n}',
            mintFee: 'Mint price: {p} ETH (paid to the creator).', mintFree: 'Minting is free.', mintLeft: 'This wallet minted {m}/{n}.',
            cantMint: 'Only the creator can mint in this collection. The creator can mint one for you, or buy one on the market.',
            soldOut: 'Sold out: {n} NFTs exist, no more can be minted.', limitReached: 'This wallet reached the mint limit ({n}).',
            batchTitle: 'Batch mint (creator)', batchHelp: 'One address per line. The design above is minted to every address (at most 100 per transaction).',
            batchBtn: 'Mint to all', batchLabel: 'Batch mint ({n} addresses)', batchNone: 'No valid address.', batchBad: 'Unreadable lines: {l}',
            errNftName: 'The name cannot be empty (at most 80 characters).', errTooBig: 'The data is too big ({n}); pick a smaller image.', errImage: 'Choose an image first.',
            errColor: 'Colors must look like #rrggbb.',
            evCreated: '{a} created the collection: {n}', evMint: '#{id} minted → {to}', evTransfer: '#{id}: {from} → {to}',
            evListed: '{a} put #{id} on sale: {p} ETH', evUnlisted: '#{id} taken off sale', evSold: '#{id} sold: {from} → {to}, {p} ETH (royalty {r} ETH)',
            evRedeemed: '#{id} marked as used (holder {a})',
            e_MintClosed: 'Only the creator can mint in this collection.', e_SoldOut: 'Sold out, no more NFTs can be minted.', e_WrongPayment: 'The ETH sent does not match the price. The page is refreshed, try again.',
            e_WalletLimit: 'This wallet reached the mint limit.', e_NotTransferable: 'This collection is soulbound.', e_NotForSale: 'This NFT is no longer for sale.',
            e_OwnPurchase: 'You cannot buy your own NFT.', e_NotOwner: 'This NFT is not yours.', e_NotCreator: 'Only the creator can do this.',
            e_AlreadyUsed: 'This NFT is already marked as used.', e_BadAddress: 'Invalid address.', e_BadInput: 'The value was not accepted.',
            e_NoToken: 'No such NFT.', e_UnsafeRecipient: 'The receiving contract does not accept NFTs.', e_PaymentFailed: 'The payment did not reach the recipient.'
        }
    };

    var K = StudioKit.make({
        name: 'NFT Studio', key: 'nft', rootId: 'nftStudio', prefix: 'ns', icon: '🖼️',
        artifact: ART, versionPrefix: 'AkadalNFT/', str: STR, firstTab: 'create',
        load: load, renderAll: renderAll, rebuild: buildShell, onAction: onAction, onInput: onInput, onKey: onKey,
        addrTags: function (a) { return S.info && K.same(a, S.info.creator) ? '<span class="ds-tag founder">' + t('creator') + '</span>' : ''; },
        onAccount: function () { S.minted = null; fillMe(); }
    });
    var S = K.S, t = K.t, esc = K.esc, $ = K.$;
    S.c = null; S.info = null; S.toks = []; S.uris = {}; S.meta = {}; S.filter = 'all'; S.sel = null; S.show = PAGE;
    S.events = []; S.evFrom = 0; S.minted = null; S.tplKey = 'rozet'; S.img = null; S.imgMode = 'card'; S.uploadUrl = null;

    // ------------------------------------------------------------------ helpers
    function findTpl(k) { for (var i = 0; i < TPL.length; i++) if (TPL[i].key === k) return TPL[i]; return null; }
    function tplIcon(k) { var tp = findTpl(k); return tp ? tp.icon : '🖼️'; }
    function L(tp) { return tp[S.lang] || tp.tr; }
    function isCreator() { return !!(S.info && K.same(S.account, S.info.creator)); }
    function b64utf8(s) {
        var bytes = new TextEncoder().encode(s), bin = '';
        for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(bin);
    }
    function utf8b64(b) {
        var bin = atob(b), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
    }
    function xml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]; }); }
    function sizeFmt(n) { return n < 1024 ? n + ' B' : K.fmtNum(n / 1024, 1) + ' KB'; }
    function okColor(c) { return /^#[0-9a-fA-F]{6}$/.test(c); }
    function safeImg(src) {
        src = String(src || '');
        if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml)[;,]/i.test(src)) return src;
        if (/^https:\/\/[^\s"'<>]+$/i.test(src)) return src;
        return null;
    }
    // tokenURI → { name, description, image, attributes, raw }
    function parseUri(uri) {
        var out = { name: '', description: '', image: null, attributes: [], raw: uri, json: null };
        try {
            var json = null, m;
            if ((m = /^data:application\/json;base64,(.*)$/s.exec(uri))) json = utf8b64(m[1]);
            else if ((m = /^data:application\/json(?:;charset=utf-8|;utf8)?,(.*)$/s.exec(uri))) json = decodeURIComponent(m[1]);
            if (json != null) {
                var o = JSON.parse(json);
                out.json = o;
                out.name = typeof o.name === 'string' ? o.name : '';
                out.description = typeof o.description === 'string' ? o.description : '';
                out.image = safeImg(o.image);
                if (Array.isArray(o.attributes)) {
                    out.attributes = o.attributes.filter(function (a) { return a && (typeof a.trait_type === 'string' || typeof a.value !== 'object'); })
                        .slice(0, 20).map(function (a) { return [String(a.trait_type == null ? '' : a.trait_type), String(a.value == null ? '' : a.value)]; });
                }
            }
        } catch (e) { /* unreadable metadata: shown as raw */ }
        return out;
    }
    function cardSvg(emoji, title, sub, c1, c2) {
        title = String(title || '').slice(0, 26);
        sub = String(sub || '').slice(0, 34);
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' +
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
            '<rect width="400" height="400" rx="28" fill="url(#g)"/>' +
            '<circle cx="200" cy="175" r="105" fill="#ffffff" fill-opacity="0.16"/>' +
            '<text x="200" y="182" font-size="130" text-anchor="middle" dominant-baseline="middle">' + xml(emoji || '✨') + '</text>' +
            '<text x="200" y="322" font-family="Arial,Helvetica,sans-serif" font-size="30" font-weight="700" fill="#ffffff" text-anchor="middle">' + xml(title) + '</text>' +
            '<text x="200" y="360" font-family="Arial,Helvetica,sans-serif" font-size="19" fill="#ffffff" fill-opacity="0.85" text-anchor="middle">' + xml(sub) + '</text></svg>';
    }
    function svgUrl(svg) { return 'data:image/svg+xml;base64,' + b64utf8(svg); }

    // ------------------------------------------------------------------ open / load
    async function openCol(input, silent) {
        try {
            var r = await K.checkContract(input, silent);
            if (!r) return false;
            S.addr = r.addr; S.c = r.contract; S.info = null; S.toks = []; S.uris = {}; S.meta = {};
            S.sel = null; S.filter = 'all'; S.show = PAGE; S.events = []; S.evFrom = 0; S.minted = null;
            K.setLast(r.addr);
            K.setHash(r.addr);
            showTab('gallery');
            await K.refresh(true);
            if (S.info) {
                K.remember(S.addr, S.info.name, S.info.symbol, S.info.template, isCreator());
                presetMint(findTpl(S.info.template) || findTpl('bos'));
            }
            return true;
        } catch (e) {
            if (window.console) console.warn('[NFT Studio] open', e);
            if (!silent) K.toast(K.friendly(e));
            return false;
        }
    }
    function closeCol() {
        S.addr = null; S.c = null; S.info = null; S.toks = []; S.sel = null; S.events = [];
        K.setLast(null); K.setHash(null);
        showTab('find');
        renderAll();
    }
    async function load() {
        var c = S.c;
        if (!c) return;
        var r = await c.info();
        if (c !== S.c) return;
        var i = {
            version: r.version, name: r.name, symbol: r.symbol, description: r.description, template: r.template, creator: r.creator,
            maxSupply: Number(r.maxSupply), mintPrice: BigInt(r.mintPrice), publicMint: !!r.publicMint, walletLimit: Number(r.walletLimit),
            transferable: !!r.transferable, royaltyBps: Number(r.royaltyBps), totalSupply: Number(r.totalSupply),
            listedCount: Number(r.listedCount), salesCount: Number(r.salesCount), salesVolume: BigInt(r.salesVolume), createdAtBlock: Number(r.createdAtBlock)
        };
        var jobs = [];
        var toks = [];
        for (var from = 1; from <= i.totalSupply; from += 300) {
            (function (f) {
                jobs.push(c.tokens(f, 300).then(function (list) {
                    list.forEach(function (x) {
                        toks.push({ id: Number(x.id), owner: x.owner, minter: x.minter, price: BigInt(x.price), used: !!x.used });
                    });
                }));
            })(from);
        }
        if (S.account && i.walletLimit > 0) jobs.push(c.mintedBy(S.account).then(function (n) { S.minted = Number(n); }));
        jobs.push(loadEvents(c, i.createdAtBlock));
        await Promise.all(jobs);
        if (c !== S.c) return;
        toks.sort(function (a, b) { return b.id - a.id; });
        S.info = i; S.toks = toks;
        await loadUris(c);
    }
    // Metadata never changes after mint, so each URI is fetched once.
    async function loadUris(c) {
        var want = visibleTokens().map(function (x) { return x.id; });
        if (S.sel != null) want.push(S.sel);
        want = want.filter(function (id) { return S.uris[id] == null; });
        if (!want.length) return;
        await Promise.all(want.slice(0, 120).map(function (id) {
            return c.tokenURI(id).then(function (u) {
                if (c !== S.c) return;
                S.uris[id] = u; S.meta[id] = parseUri(u);
            }).catch(function () { /* missing token: try again later */ });
        }));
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
        if (S.events.length > 600) S.events = S.events.slice(-600);
        S.evFrom = to + 1;
    }

    // ------------------------------------------------------------------ shell
    function buildShell() {
        S.root.innerHTML =
            '<div class="ds-bar ds-walletbar" id="nsWallet"></div>' +
            '<div class="ds-bar ds-daobar" id="nsBar" hidden></div>' +
            '<div class="ds-tabs" id="nsTabs" role="tablist"></div>' +
            '<div class="ds-tx" id="nsTx" hidden></div>' +
            TABS.map(function (k) { return '<div class="ds-panel" id="nsP-' + k + '" hidden></div>'; }).join('');
        buildCreate();
        buildFind();
        buildMint();
        showTab(S.tab);
        K.renderTx();
    }
    function showTab(k) {
        if (COL_TABS.indexOf(k) >= 0 && !S.addr) k = 'create';
        S.tab = k;
        TABS.forEach(function (x) { var p = $('nsP-' + x); if (p) p.hidden = x !== k; });
        renderTabs();
        if (k === 'find') renderFind();
        if (k === 'mint') renderMint();
    }
    function renderAll() {
        K.setHtml($('nsWallet'), K.walletBarHtml());
        renderBar(); renderTabs(); K.renderTx();
        renderGallery(); renderMintState(); renderEvents();
        if (S.tab === 'find') renderFind();
    }
    function renderBar() {
        var el = $('nsBar');
        if (!el) return;
        if (!S.addr) { el.hidden = true; return; }
        el.hidden = false;
        var i = S.info;
        K.setHtml(el, '<span class="ds-dao-icon">' + (i ? tplIcon(i.template) : '🖼️') + '</span>' +
            '<div class="ds-dao-id"><div class="ds-dao-name">' + (i ? esc(i.name) + ' <span class="ds-muted">(' + esc(i.symbol) + ')</span>' : t('loading')) + '</div>' +
            '<div class="ds-mono ds-muted ds-dao-addr">' + S.addr + '</div></div>' +
            (i ? '<span class="ds-pill">' + (i.transferable ? '🔁 ERC-721' : '🔒 Soulbound') + '</span>' : '') +
            '<span class="ds-grow"></span>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="copy" data-val="' + S.addr + '">⧉ ' + t('copyAddr') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="share">🔗 ' + t('share') + '</button>' +
            '<a class="btn btn-sm btn-ghost" href="' + K.CFG.explorer + '/account/' + S.addr + '" target="_blank" rel="noopener">↗ ' + t('explorer') + '</a>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="close-col" title="' + t('remove') + '">✕</button>');
    }
    function renderTabs() {
        var el = $('nsTabs');
        if (!el) return;
        K.setHtml(el, TABS.map(function (k) {
            var dis = COL_TABS.indexOf(k) >= 0 && !S.addr;
            return '<button type="button" role="tab" class="ds-tab' + (S.tab === k ? ' active' : '') + '" data-act="tab" data-tab="' + k + '"' +
                (dis ? ' disabled title="' + esc(t('needCol')) + '"' : '') + '>' + t('tab_' + k) + '</button>';
        }).join(''));
    }

    // ------------------------------------------------------------------ create
    function buildCreate() {
        var tpls = TPL.map(function (tp) {
            var l = L(tp);
            return '<button type="button" class="ds-tpl" data-act="tpl" data-key="' + tp.key + '">' +
                '<span class="ds-tpl-top"><span class="ds-tpl-icon">' + tp.icon + '</span><span class="ds-tpl-badge">' + esc(l.badge) + '</span></span>' +
                '<span class="ds-tpl-title">' + esc(l.title) + '</span><span class="ds-tpl-short">' + esc(l.short) + '</span></button>';
        }).join('');
        var num = function (id, step) { return '<input id="' + id + '" type="text" inputmode="' + (step ? 'numeric' : 'decimal') + '" class="form-input form-input-sm">'; };
        $('nsP-create').innerHTML =
            '<div class="card"><div class="card-title">1. ' + t('step1') + '</div><div class="ds-tpl-grid">' + tpls + '</div><div id="nsTplInfo" class="ds-tpl-info"></div></div>' +
            '<div class="card"><div class="card-title">2. ' + t('step2') + '</div><div class="ds-row">' +
            K.field('nsCName', t('colName'), '<input id="nsCName" class="form-input form-input-sm" maxlength="64">', 'ds-wide') +
            K.field('nsCSymbol', t('symbol'), '<input id="nsCSymbol" class="form-input form-input-sm" maxlength="11">', 'ds-narrow') + '</div>' +
            K.field('nsCDesc', t('description'), '<textarea id="nsCDesc" class="form-input form-textarea ds-textarea" rows="2" maxlength="1000"></textarea>') + '</div>' +
            '<div class="card"><div class="card-title">3. ' + t('step3') + '</div>' +
            '<div class="form-label">' + t('mintWho') + '</div><div class="ds-radio-cards">' +
            '<label class="ds-radio-card"><input type="radio" name="nsCMint" value="0"><span><strong>' + t('mintCreator') + '</strong><span>' + t('mintCreatorD') + '</span></span></label>' +
            '<label class="ds-radio-card"><input type="radio" name="nsCMint" value="1"><span><strong>' + t('mintPublic') + '</strong><span>' + t('mintPublicD') + '</span></span></label></div>' +
            '<div class="ds-row">' +
            K.field('nsCPrice', t('price'), num('nsCPrice'), '', t('priceHelp')) +
            K.field('nsCLimit', t('limit'), num('nsCLimit', '1'), '', t('limitHelp')) +
            K.field('nsCSupply', t('supply'), num('nsCSupply', '1'), '', t('supplyHelp')) +
            K.field('nsCRoyalty', t('royalty'), '<input id="nsCRoyalty" type="text" inputmode="decimal" class="form-input form-input-sm">', '', t('royaltyHelp')) +
            '</div>' +
            '<label class="ds-check"><input type="checkbox" id="nsCTrans"> <span>' + t('transferable') + '</span></label>' +
            '<div class="ds-help">' + t('transferableOff') + '</div></div>' +
            '<div class="card ds-deploy-card"><div class="card-title">4. ' + t('step4') + '</div>' +
            '<div id="nsCSummary" class="ds-summary"></div><div id="nsCErrors" class="ds-errors"></div>' +
            '<button type="button" class="btn btn-purple btn-full" data-act="deploy">🖼️ ' + t('deploy') + '</button><div id="nsCResult"></div></div>';
        applyTemplate(S.tplKey);
    }
    function applyTemplate(key) {
        var tp = findTpl(key) || TPL[0];
        S.tplKey = tp.key;
        var l = L(tp);
        K.val('nsCName', l.name); K.val('nsCSymbol', l.symbol); K.val('nsCDesc', l.desc);
        S.root.querySelectorAll('input[name="nsCMint"]').forEach(function (r) { r.checked = r.value === (tp.publicMint ? '1' : '0'); });
        var dec = function (x) { return S.lang === 'tr' ? String(x).replace('.', ',') : String(x); };
        K.val('nsCPrice', dec(tp.price)); K.val('nsCLimit', tp.limit); K.val('nsCSupply', tp.supply); K.val('nsCRoyalty', dec(tp.royalty));
        $('nsCTrans').checked = !!tp.transferable;
        S.root.querySelectorAll('#nsP-create .ds-tpl').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-key') === tp.key); });
        var h = '<div class="ds-tpl-desc"><strong>' + tp.icon + ' ' + esc(l.title) + '.</strong> ' + esc(l.short) + '</div>';
        if (l.real) h += '<div class="ds-tpl-note"><strong>' + t('tplReal') + ':</strong> ' + esc(l.real) + '</div>';
        if (l.tryIt) h += '<div class="ds-tpl-note"><strong>' + t('tplTry') + ':</strong> ' + esc(l.tryIt) + '</div>';
        K.setHtml($('nsTplInfo'), h);
        K.setHtml($('nsCResult'), '');
        renderCreateSummary();
    }
    function readInt(id, label, errs) {
        var s = String(($(id) && $(id).value) || '').trim();
        if (s === '') return 0;
        if (!/^\d+$/.test(s)) { errs.push(t('errInt', { f: label })); return 0; }
        return Number(s);
    }
    function readCreate() {
        var f = { errs: [] };
        f.name = $('nsCName').value.trim();
        f.symbol = $('nsCSymbol').value.trim();
        f.desc = $('nsCDesc').value.trim();
        var r = S.root.querySelector('input[name="nsCMint"]:checked');
        f.publicMint = !!r && r.value === '1';
        f.price = K.parseAmt($('nsCPrice').value, true);
        if (f.price == null) { f.errs.push(t('errPrice')); f.price = 0n; }
        f.limit = readInt('nsCLimit', t('limit'), f.errs);
        f.supply = readInt('nsCSupply', t('supply'), f.errs);
        var roy = Number(String($('nsCRoyalty').value || '0').replace(',', '.'));
        if (!isFinite(roy) || roy < 0 || roy > 20) { f.errs.push(t('errRoyalty')); roy = 0; }
        f.royaltyBps = Math.round(roy * 100);
        f.transferable = $('nsCTrans').checked;
        if (!f.name || new TextEncoder().encode(f.name).length > 64) f.errs.push(t('errName'));
        if (!f.symbol || new TextEncoder().encode(f.symbol).length > 11) f.errs.push(t('errSymbol'));
        return f;
    }
    function rulesHtml(p) {
        var out = [];
        out.push(p.publicMint ? t('sumMint1') : t('sumMint0'));
        if (p.publicMint) out.push(p.price > 0n ? t('sumPrice', { p: K.fmtUnits(p.price, 6) }) : t('sumFree'));
        if (p.publicMint && p.limit > 0) out.push(t('sumLimit', { n: p.limit }));
        out.push(p.supply > 0 ? t('sumSupply', { n: K.fmtInt(p.supply) }) : t('sumSupplyInf'));
        out.push(p.transferable ? t('sumTrans') : t('sumSoul'));
        if (p.transferable) out.push(p.royaltyBps > 0 ? t('sumRoyalty', { p: K.pct(p.royaltyBps) }) : t('sumNoRoyalty'));
        return '<ul class="ds-rules">' + out.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>';
    }
    function renderCreateSummary() {
        var f = readCreate();
        K.setHtml($('nsCSummary'), rulesHtml(f));
        K.setHtml($('nsCErrors'), f.errs.length ? '<ul>' + f.errs.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '');
    }
    async function deploy() {
        var f = readCreate();
        if (f.errs.length) { renderCreateSummary(); K.toast(t('fixErrors')); return; }
        var a = await K.deploy(t('deployLabel'), {
            name: f.name, symbol: f.symbol, description: f.desc, template: S.tplKey,
            maxSupply: BigInt(f.supply), mintPrice: f.price, publicMint: f.publicMint, walletLimit: BigInt(f.limit),
            transferable: f.transferable, royaltyBps: BigInt(f.royaltyBps)
        });
        if (!a) return;
        K.remember(a, f.name, f.symbol, S.tplKey, true);
        K.setHtml($('nsCResult'), '<div class="info-box info-green ds-result"><strong>✅ ' + t('deployed') + '</strong> ' +
            t('deployedAddr', { a: '<span class="ds-mono">' + a + '</span>' }) + '</div>');
        var tp = findTpl(S.tplKey);
        if (tp) presetMint(tp);
        await openCol(a);
        showTab('mint');
    }

    // ------------------------------------------------------------------ find
    function buildFind() {
        $('nsP-find').innerHTML =
            '<div class="card"><div class="card-title">🔎 ' + t('findTitle') + '</div>' +
            '<div class="ds-inline"><input id="nsFindAddr" class="form-input form-input-sm ds-mono" placeholder="' + esc(t('findPh')) + '">' +
            '<button type="button" class="btn btn-sm btn-blue" data-act="open">' + t('open') + '</button></div></div>' +
            '<div class="card"><div class="card-title">🗂️ ' + t('mine') + '</div><div id="nsFindMine"></div></div>' +
            '<div class="card"><div class="ds-list-head"><div class="card-title">⛓️ ' + t('chainCols') + '</div>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="scan">🔄 ' + t('scan') + '</button></div><div id="nsFindChain"></div></div>';
    }
    function renderFind() {
        K.setHtml($('nsFindMine'), K.findListHtml(tplIcon));
        var c = S.chainList, h = '';
        if (S.scanning) h = '<p class="ds-empty"><span class="ds-spinner"></span> ' + t('scanning') + '</p>';
        else if (c && !c.length) h = '<p class="ds-empty">' + t('noChainCols') + '</p>';
        else if (c) {
            h = '<div class="table-wrap"><table class="ds-table"><thead><tr><th>' + t('colName') + '</th><th>' + t('creator') + '</th><th class="r">' + t('block') + '</th><th></th></tr></thead><tbody>' +
                c.map(function (d) {
                    return '<tr><td>' + tplIcon(d.template) + ' ' + esc(d.name) + ' <span class="ds-muted">(' + esc(d.symbol) + ')</span></td><td>' + K.addrHtml(d.creator) + '</td>' +
                        '<td class="r">#' + K.fmtInt(d.block) + '</td><td><button type="button" class="btn btn-sm btn-ghost" data-act="open" data-val="' + d.addr + '">' + t('open') + '</button></td></tr>';
                }).join('') + '</tbody></table></div>';
        }
        K.setHtml($('nsFindChain'), h);
    }
    async function scan() {
        if (S.scanning) return;
        S.scanning = true; renderFind();
        try {
            var list = await K.scanCreated('CollectionCreated');
            S.chainList = list.filter(function (x) { return x.args.template !== 'test'; }).slice(0, 200).map(function (x) {
                return { addr: x.addr, creator: x.args.creator, name: x.args.name, symbol: x.args.symbol, template: x.args.template, block: x.block };
            });
        } catch (e) { K.toast(K.friendly(e)); }
        S.scanning = false;
        renderFind();
    }

    // ------------------------------------------------------------------ gallery
    function filtered() {
        return S.toks.filter(function (x) {
            if (S.filter === 'mine') return K.same(x.owner, S.account);
            if (S.filter === 'sale') return x.price > 0n;
            return true;
        });
    }
    function visibleTokens() { return filtered().slice(0, S.show); }
    function imgHtml(id, cls) {
        var m = S.meta[id];
        if (!m) return '<div class="ns-img ns-img-wait ' + (cls || '') + '"><span class="ds-spinner"></span></div>';
        if (!m.image) return '<div class="ns-img ns-img-none ' + (cls || '') + '">🖼️</div>';
        return '<img class="ns-img ' + (cls || '') + '" src="' + esc(m.image) + '" alt="' + esc(m.name) + '" loading="lazy">';
    }
    function tokenTitle(id) {
        var m = S.meta[id];
        return (m && m.name ? esc(m.name) : esc(S.info ? S.info.symbol : 'NFT')) + ' <span class="ds-muted">#' + id + '</span>';
    }
    function renderGallery() {
        var el = $('nsP-gallery');
        if (!el) return;
        if (!S.addr) { K.setHtml(el, ''); return; }
        var i = S.info;
        if (!i) { K.setHtml(el, '<div class="card"><p class="ds-empty"><span class="ds-spinner"></span> ' + t('loading') + '</p></div>'); return; }
        var owners = {};
        S.toks.forEach(function (x) { owners[x.owner.toLowerCase()] = 1; });
        var mineN = S.toks.filter(function (x) { return K.same(x.owner, S.account); }).length;
        var h = '<div class="card"><div class="te-metrics">' +
            K.metric(t('minted'), K.fmtInt(i.totalSupply) + (i.maxSupply ? ' / ' + K.fmtInt(i.maxSupply) : ''), 'purple') +
            K.metric(t('owners'), K.fmtInt(Object.keys(owners).length), 'blue') +
            K.metric(t('forSale'), K.fmtInt(i.listedCount), 'orange') +
            K.metric(t('volume'), K.fmtUnits(i.salesVolume, 4) + ' ETH', 'green') + '</div>' +
            (i.description ? '<p class="ds-help ds-mt">' + esc(i.description) + '</p>' : '') +
            rulesHtml({ publicMint: i.publicMint, price: i.mintPrice, limit: i.walletLimit, supply: i.maxSupply, transferable: i.transferable, royaltyBps: i.royaltyBps }) + '</div>';
        if (S.sel != null) h += detailHtml(S.sel);
        var list = filtered(), shown = list.slice(0, S.show);
        h += '<div class="card"><div class="ds-list-head"><div class="ds-filter">' +
            fbtn('all', t('fAll') + ' (' + S.toks.length + ')') + fbtn('mine', t('fMine') + ' (' + mineN + ')') +
            (i.transferable ? fbtn('sale', t('fSale') + ' (' + i.listedCount + ')') : '') + '</div></div>';
        if (!S.toks.length) h += '<p class="ds-empty">' + t('noTokens') + '</p>';
        else if (!list.length) h += '<p class="ds-empty">' + t('noMatch') + '</p>';
        else {
            h += '<div class="ns-grid">' + shown.map(function (x) {
                var badges = '';
                if (x.price > 0n) badges += '<span class="ns-badge sale">' + K.fmtUnits(x.price, 4) + ' ETH</span>';
                if (x.used) badges += '<span class="ns-badge used">' + t('used') + '</span>';
                if (K.same(x.owner, S.account)) badges += '<span class="ns-badge me">' + t('you') + '</span>';
                return '<button type="button" class="ns-card' + (S.sel === x.id ? ' active' : '') + '" data-act="sel" data-id="' + x.id + '">' + imgHtml(x.id) +
                    '<span class="ns-card-body"><span class="ns-card-title">' + tokenTitle(x.id) + '</span><span class="ns-badges">' + badges + '</span></span></button>';
            }).join('') + '</div>';
            if (list.length > shown.length) h += '<div class="ds-actions"><button type="button" class="btn btn-sm btn-ghost" data-act="more">' + t('more') + '</button></div>';
        }
        h += '</div>';
        if (document.activeElement && el.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; // do not wipe what the user is typing
        K.setHtml(el, h);
    }
    function fbtn(k, label) {
        return '<button type="button" class="ds-fbtn' + (S.filter === k ? ' active' : '') + '" data-act="filter" data-f="' + k + '">' + label + '</button>';
    }
    function detailHtml(id) {
        var x = null;
        for (var n = 0; n < S.toks.length; n++) if (S.toks[n].id === id) x = S.toks[n];
        if (!x) return '';
        var i = S.info, m = S.meta[id], mine = K.same(x.owner, S.account);
        var h = '<div class="card ns-detail"><div class="ns-detail-grid"><div>' + imgHtml(id, 'ns-img-big') + '</div><div>' +
            '<div class="ds-list-head"><div class="card-title">' + tokenTitle(id) + '</div>' +
            '<button type="button" class="ds-icon-btn" data-act="unsel" title="' + t('close') + '">✕</button></div>' +
            (m && m.description ? '<p>' + esc(m.description) + '</p>' : '');
        if (m && m.attributes.length) {
            h += '<div class="ns-attrs">' + m.attributes.map(function (a) {
                return '<span class="ns-attr"><span>' + esc(a[0]) + '</span><strong>' + esc(a[1]) + '</strong></span>';
            }).join('') + '</div>';
        }
        h += '<div class="ds-kv"><span>' + t('owner') + '</span>' + K.addrHtml(x.owner) + '</div>' +
            '<div class="ds-kv"><span>' + t('minter') + '</span>' + K.addrHtml(x.minter) + '</div>';
        if (x.price > 0n) h += '<div class="ds-kv"><span>🏷️</span><strong>' + t('statusSale', { p: K.fmtUnits(x.price, 6) }) + '</strong></div>';
        if (x.used) h += '<div class="ds-kv"><span>🎟️</span><strong>' + t('used') + '</strong></div>';
        if (!i.transferable) h += '<p class="ds-help">🔒 ' + t('soulNote') + '</p>';
        else if (i.royaltyBps) h += '<p class="ds-help">' + t('royaltyNote', { p: K.pct(i.royaltyBps) }) + '</p>';
        var acts = '';
        if (mine && i.transferable) {
            acts += '<div class="ds-inline"><input id="nsSendTo" class="form-input form-input-sm ds-mono" placeholder="' + esc(t('sendTo')) + '">' +
                '<button type="button" class="btn btn-sm btn-green" data-act="send" data-id="' + id + '">' + t('send') + '</button></div>';
            if (x.price > 0n) acts += '<div class="ds-actions"><button type="button" class="btn btn-sm btn-ghost" data-act="unlist" data-id="' + id + '">' + t('unlist') + '</button></div>';
            else acts += '<div class="ds-inline"><input id="nsListPrice" type="text" inputmode="decimal" class="form-input form-input-sm" placeholder="' + esc(t('listPrice')) + '">' +
                '<button type="button" class="btn btn-sm btn-orange" data-act="list" data-id="' + id + '">🏷️ ' + t('list') + '</button></div>';
        }
        if (!mine && x.price > 0n) acts += '<div class="ds-actions"><button type="button" class="btn btn-orange" data-act="buy" data-id="' + id + '">💰 ' + t('buy', { p: K.fmtUnits(x.price, 6) }) + '</button></div>';
        if (isCreator() && !x.used) acts += '<div class="ds-actions"><button type="button" class="btn btn-sm btn-ghost" data-act="redeem" data-id="' + id + '" title="' + esc(t('redeemHelp')) + '">🎟️ ' + t('redeem') + '</button></div>';
        acts += '<div class="ds-actions"><button type="button" class="btn btn-sm btn-ghost" data-act="watch" data-id="' + id + '">🦊 ' + t('addNft') + '</button></div>';
        h += acts;
        if (m) {
            var shown = m.json ? JSON.stringify(m.json, function (k, v) { return typeof v === 'string' && v.length > 140 ? v.slice(0, 120) + '… (' + v.length + ')' : v; }, 2) : String(m.raw).slice(0, 400);
            h += '<details class="ns-raw"><summary>' + t('raw') + '</summary><p class="ds-help">' + t('rawHelp') + '</p><pre class="ds-mono">' + esc(shown) + '</pre></details>';
        }
        return h + '</div></div></div>';
    }

    // ------------------------------------------------------------------ mint
    function buildMint() {
        $('nsP-mint').innerHTML =
            '<div class="card"><div class="card-title">✨ ' + t('mintTitle') + '</div><div id="nsMState"></div>' +
            '<div class="ns-mint-grid"><div>' +
            K.field('nsMName', t('nftName'), '<input id="nsMName" class="form-input form-input-sm" maxlength="80">') +
            K.field('nsMDesc', t('nftDesc'), '<textarea id="nsMDesc" class="form-input form-textarea ds-textarea" rows="2" maxlength="500"></textarea>') +
            '<div class="form-label">' + t('image') + '</div><div class="ds-filter ds-mb">' +
            '<button type="button" class="ds-fbtn" data-act="img-mode" data-m="card">🎨 ' + t('imgCard') + '</button>' +
            '<button type="button" class="ds-fbtn" data-act="img-mode" data-m="upload">📁 ' + t('imgUpload') + '</button></div>' +
            '<div id="nsMCard" class="ds-row">' +
            K.field('nsMEmoji', t('emoji'), '<input id="nsMEmoji" class="form-input form-input-sm" maxlength="8">', 'ds-narrow') +
            K.field('nsMSub', t('subtitle'), '<input id="nsMSub" class="form-input form-input-sm" maxlength="34">') +
            K.field('nsMC1', t('color1'), '<input id="nsMC1" type="color" class="form-input form-input-sm ns-color">', 'ds-narrow') +
            K.field('nsMC2', t('color2'), '<input id="nsMC2" type="color" class="form-input form-input-sm ns-color">', 'ds-narrow') + '</div>' +
            '<div id="nsMUpload" hidden>' + K.field('nsMFile', t('upload'), '<input id="nsMFile" type="file" accept="image/*" class="form-input form-input-sm">', '', t('uploadHelp')) + '</div>' +
            '<div class="form-label">' + t('attrs') + '</div><div id="nsMAttrs"></div>' +
            '<div class="ds-actions"><button type="button" class="btn btn-sm btn-ghost" data-act="attr-add">' + t('addAttr') + '</button></div>' +
            K.field('nsMTo', t('to'), '<div class="ds-inline"><input id="nsMTo" class="form-input form-input-sm ds-mono" placeholder="0x…">' +
                '<button type="button" class="btn btn-sm btn-ghost" data-act="to-me">' + t('me') + '</button></div>') +
            '<div id="nsMFee" class="ds-help"></div>' +
            '<button type="button" class="btn btn-green btn-full" data-act="mint" id="nsMBtn">✨ ' + t('mintBtn') + '</button>' +
            '</div><div><div class="form-label">' + t('preview') + '</div><div id="nsMPrev" class="ns-preview"></div><div id="nsMSize" class="ds-help"></div></div></div></div>' +
            '<div class="card" id="nsBatchCard" hidden><div class="card-title">📦 ' + t('batchTitle') + '</div>' +
            '<p class="ds-help">' + t('batchHelp') + '</p>' +
            '<textarea id="nsBList" class="form-input form-textarea ds-textarea ds-mono" rows="4" placeholder="0x…"></textarea>' +
            '<div class="ds-actions"><button type="button" class="btn btn-sm btn-purple" data-act="batch">📦 ' + t('batchBtn') + '</button></div></div>';
        var tp = findTpl(S.info ? S.info.template : S.tplKey) || TPL[0];
        presetMint(tp);
    }
    function presetMint(tp) {
        if (!$('nsMName')) return;
        var l = L(tp);
        K.val('nsMName', l.name); K.val('nsMDesc', l.desc); K.val('nsMEmoji', tp.emoji); K.val('nsMSub', '');
        K.val('nsMC1', tp.colors[0]); K.val('nsMC2', tp.colors[1]);
        setAttrRows(l.attrs || []);
        fillMe();
        setImgMode('card');
    }
    // Fill "to" with the wallet, and follow account switches unless the user typed another address.
    function fillMe() {
        var el = $('nsMTo');
        if (!el || !S.account) return;
        if (!el.value || K.same(el.value, S.autoTo)) { el.value = S.account; S.autoTo = S.account; }
    }
    function setAttrRows(rows) {
        K.$('nsMAttrs').innerHTML = rows.map(function (r) { return attrRow(r[0], r[1]); }).join('');
    }
    function attrRow(k, v) {
        return '<div class="ds-inline ns-attr-row"><input class="form-input form-input-sm ns-ak" maxlength="30" placeholder="' + esc(t('attrKey')) + '" value="' + esc(k) + '">' +
            '<input class="form-input form-input-sm ns-av" maxlength="60" placeholder="' + esc(t('attrVal')) + '" value="' + esc(v) + '">' +
            '<button type="button" class="ds-icon-btn" data-act="attr-del" title="' + t('remove') + '">✕</button></div>';
    }
    function setImgMode(m) {
        S.imgMode = m === 'upload' ? 'upload' : 'card';
        $('nsMCard').hidden = S.imgMode !== 'card';
        $('nsMUpload').hidden = S.imgMode !== 'upload';
        S.root.querySelectorAll('#nsP-mint [data-act="img-mode"]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-m') === S.imgMode); });
        renderPreview();
    }
    function readMint() {
        var f = { errs: [] };
        f.name = $('nsMName').value.trim();
        f.desc = $('nsMDesc').value.trim();
        if (!f.name || f.name.length > 80) f.errs.push(t('errNftName'));
        f.attrs = [];
        S.root.querySelectorAll('#nsMAttrs .ns-attr-row').forEach(function (row) {
            var k = row.querySelector('.ns-ak').value.trim(), v = row.querySelector('.ns-av').value.trim();
            if (k || v) f.attrs.push({ trait_type: k, value: v });
        });
        if (S.imgMode === 'card') {
            var c1 = $('nsMC1').value, c2 = $('nsMC2').value;
            if (!okColor(c1) || !okColor(c2)) { f.errs.push(t('errColor')); c1 = '#334155'; c2 = '#64748b'; }
            f.image = svgUrl(cardSvg($('nsMEmoji').value.trim(), f.name, $('nsMSub').value.trim(), c1, c2));
        } else {
            f.image = S.uploadUrl;
            if (!f.image) f.errs.push(t('errImage'));
        }
        var meta = { name: f.name, description: f.desc, image: f.image || '', attributes: f.attrs };
        f.uri = 'data:application/json;base64,' + b64utf8(JSON.stringify(meta));
        f.size = f.uri.length;
        if (f.size > MAX_URI) f.errs.push(t('errTooBig', { n: sizeFmt(f.size) }));
        return f;
    }
    function renderPreview() {
        if (!$('nsMPrev')) return;
        var f = readMint();
        K.setHtml($('nsMPrev'), f.image ? '<img class="ns-img ns-img-big" src="' + esc(f.image) + '" alt="">' : '<div class="ns-img ns-img-none ns-img-big">🖼️</div>');
        K.setHtml($('nsMSize'), t('dataSize', { n: sizeFmt(f.size) }) + (f.errs.length ? '<br>' + f.errs.map(esc).join('<br>') : ''));
    }
    function renderMintState() {
        var el = $('nsMState');
        if (!el) return;
        var i = S.info, msg = '', block = false;
        if (i) {
            if (i.maxSupply && i.totalSupply >= i.maxSupply) { msg = t('soldOut', { n: K.fmtInt(i.maxSupply) }); block = true; }
            else if (!i.publicMint && !isCreator()) { msg = t('cantMint'); block = true; }
            else if (!isCreator() && i.walletLimit && S.minted != null && S.minted >= i.walletLimit) { msg = t('limitReached', { n: i.walletLimit }); block = true; }
        }
        K.setHtml(el, msg ? '<div class="info-box info-orange">' + esc(msg) + '</div>' : '');
        var btn = $('nsMBtn');
        if (btn) btn.disabled = block;
        var fee = '';
        if (i) {
            fee = (isCreator() || i.mintPrice === 0n) ? t('mintFree') : t('mintFee', { p: K.fmtUnits(i.mintPrice, 6) });
            if (!isCreator() && i.walletLimit && S.minted != null) fee += ' ' + t('mintLeft', { m: S.minted, n: i.walletLimit });
        }
        K.setHtml($('nsMFee'), fee);
        var bc = $('nsBatchCard');
        if (bc) bc.hidden = !isCreator();
    }
    function renderMint() { renderMintState(); renderPreview(); }
    function readUpload(file) {
        return new Promise(function (resolve, reject) {
            var fr = new FileReader();
            fr.onerror = function () { reject(fr.error); };
            fr.onload = function () {
                var img = new Image();
                img.onerror = function () { reject(new Error('image')); };
                img.onload = function () {
                    // Shrink until the picture fits in one transaction (about 28 KB as a data URL).
                    var url = '';
                    [320, 240, 160].some(function (max) {
                        var w = img.width, h = img.height, s = Math.min(1, max / Math.max(w, h));
                        var cv = document.createElement('canvas');
                        cv.width = Math.max(1, Math.round(w * s)); cv.height = Math.max(1, Math.round(h * s));
                        var ctx = cv.getContext('2d');
                        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
                        ctx.drawImage(img, 0, 0, cv.width, cv.height);
                        for (var q = 0.82; q > 0.3; q -= 0.12) {
                            url = cv.toDataURL('image/jpeg', q);
                            if (url.length <= 28000) return true;
                        }
                        return false;
                    });
                    resolve(url);
                };
                img.src = fr.result;
            };
            fr.readAsDataURL(file);
        });
    }
    async function mint() {
        var f = readMint();
        if (f.errs.length) { K.toast(f.errs[0]); return; }
        if (!S.account && !(await K.connect(false))) return;
        fillMe();
        var to = K.normAddr($('nsMTo').value);
        if (!to) { K.toast(t('badAddr')); return; }
        var value = isCreator() ? 0n : S.info.mintPrice;
        var rc = await K.call(t('mintLabel'), 'mint', [to, f.uri], value);
        if (rc) { S.filter = 'all'; showTab('gallery'); }
    }
    async function batch() {
        var f = readMint();
        if (f.errs.length) { K.toast(f.errs[0]); return; }
        var bad = [], addrs = [];
        $('nsBList').value.split(/[\s,;]+/).forEach(function (line) {
            if (!line) return;
            var a = K.normAddr(line);
            if (a) addrs.push(a); else bad.push(line);
        });
        if (bad.length) { K.toast(t('batchBad', { l: esc(bad.slice(0, 3).join(', ')) })); return; }
        if (!addrs.length) { K.toast(t('batchNone')); return; }
        for (var k = 0; k < addrs.length; k += BATCH) {
            var part = addrs.slice(k, k + BATCH);
            var rc = await K.call(t('batchLabel', { n: part.length }), 'mintBatch', [part, f.uri]);
            if (!rc) return;
        }
        $('nsBList').value = '';
        showTab('gallery');
    }

    // ------------------------------------------------------------------ events
    function evText(e) {
        var a = e.args;
        switch (e.name) {
            case 'CollectionCreated': return t('evCreated', { a: K.addrHtml(a.creator), n: esc(a.name) });
            case 'Transfer':
                if (a.from === K.ZERO) return t('evMint', { id: a.tokenId.toString(), to: K.addrHtml(a.to) });
                return t('evTransfer', { id: a.tokenId.toString(), from: K.addrHtml(a.from), to: K.addrHtml(a.to) });
            case 'Listed': return t('evListed', { a: K.addrHtml(a.seller), id: a.tokenId.toString(), p: K.fmtUnits(a.price, 6) });
            case 'Unlisted': return t('evUnlisted', { id: a.tokenId.toString() });
            case 'Sold': return t('evSold', { id: a.tokenId.toString(), from: K.addrHtml(a.seller), to: K.addrHtml(a.buyer), p: K.fmtUnits(a.price, 6), r: K.fmtUnits(a.royalty, 6) });
            case 'Redeemed': return t('evRedeemed', { id: a.tokenId.toString(), a: K.addrHtml(a.holder) });
            default: return esc(e.name);
        }
    }
    function renderEvents() {
        var el = $('nsP-events');
        if (!el || !S.addr) return;
        var list = S.events.filter(function (e) { return e.name !== 'Approval' && e.name !== 'ApprovalForAll' && !(e.name === 'Unlisted' && soldInSameTx(e)); }).slice(-200).reverse();
        K.setHtml(el, '<div class="card"><div class="card-title">📜 ' + t('tab_events').replace(/^\S+\s/, '') + '</div>' + (list.length ? '<div class="ds-events">' + list.map(function (e) {
            var icon = e.name === 'Transfer' && e.args.from === K.ZERO ? EV_ICON.Mint : (EV_ICON[e.name] || '•');
            return '<div class="ds-ev"><span class="ds-ev-icon">' + icon + '</span><span class="ds-ev-text">' + evText(e) + '</span>' +
                '<span class="ds-ev-meta">#' + K.fmtInt(e.block) + ' ' + K.txLink(e.tx) + '</span></div>';
        }).join('') + '</div>' : '<p class="ds-empty">' + t('evNone') + '</p>') + '</div>');
    }
    function soldInSameTx(e) {
        return S.events.some(function (x) { return x.name === 'Sold' && x.tx === e.tx; }) ||
            S.events.some(function (x) { return x.name === 'Transfer' && x.tx === e.tx && x.args.from !== K.ZERO; });
    }

    // ------------------------------------------------------------------ actions
    async function onAction(act, el) {
        var id = Number(el.getAttribute('data-id'));
        switch (act) {
            case 'tab': showTab(el.getAttribute('data-tab')); return;
            case 'tpl': applyTemplate(el.getAttribute('data-key')); return;
            case 'deploy': return deploy();
            case 'open': return openCol(el.getAttribute('data-val') || ($('nsFindAddr') && $('nsFindAddr').value));
            case 'forget': K.forget(el.getAttribute('data-val')); renderFind(); return;
            case 'scan': return scan();
            case 'close-col': closeCol(); return;
            case 'filter': S.filter = el.getAttribute('data-f'); S.show = PAGE; renderGallery(); await loadUris(S.c); renderGallery(); return;
            case 'more': S.show += PAGE; renderGallery(); await loadUris(S.c); renderGallery(); return;
            case 'sel': S.sel = id; renderGallery(); await loadUris(S.c); renderGallery(); S.root.querySelector('.ns-detail') && S.root.querySelector('.ns-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return;
            case 'unsel': S.sel = null; renderGallery(); return;
            case 'send': {
                var to = K.normAddr($('nsSendTo') && $('nsSendTo').value);
                if (!to) { K.toast(t('badAddr')); return; }
                return K.call(t('sendLabel'), 'safeTransferFrom(address,address,uint256)', [S.account, to, BigInt(id)]);
            }
            case 'list': {
                var p = K.parseAmt($('nsListPrice') && $('nsListPrice').value, false);
                if (p == null) { K.toast(t('errAmount', { a: esc(($('nsListPrice') && $('nsListPrice').value) || '') })); return; }
                return K.call(t('listLabel'), 'list', [BigInt(id), p]);
            }
            case 'unlist': return K.call(t('unlistLabel'), 'unlist', [BigInt(id)]);
            case 'buy': {
                var x = S.toks.filter(function (y) { return y.id === id; })[0];
                if (!x || x.price === 0n) return;
                return K.call(t('buyLabel'), 'buy', [BigInt(id)], x.price);
            }
            case 'redeem': return K.call(t('redeemLabel'), 'redeem', [BigInt(id)]);
            case 'watch': {
                var ok = await K.watchAsset({ type: 'ERC721', options: { address: S.addr, tokenId: String(id) } });
                if (ok) K.toast(t('nftAdded'));
                return;
            }
            case 'img-mode': setImgMode(el.getAttribute('data-m')); return;
            case 'attr-add': $('nsMAttrs').insertAdjacentHTML('beforeend', attrRow('', '')); return;
            case 'attr-del': el.closest('.ns-attr-row').remove(); renderPreview(); return;
            case 'to-me': if (S.account || await K.connect(false)) K.val('nsMTo', S.account); return;
            case 'mint': return mint();
            case 'batch': return batch();
        }
    }
    function onInput(e) {
        var tg = e.target;
        if (!tg || !tg.closest) return;
        if (tg.closest('#nsP-create')) renderCreateSummary();
        if (tg.id === 'nsMFile' && e.type === 'change') {
            var file = tg.files && tg.files[0];
            if (!file) return;
            readUpload(file).then(function (url) { S.uploadUrl = url; renderPreview(); }, function () { K.toast(t('errImage')); });
            return;
        }
        if (tg.closest('#nsP-mint')) renderPreview();
    }
    function onKey(e) {
        if (e.key === 'Enter' && e.target && e.target.id === 'nsFindAddr') { e.preventDefault(); openCol(e.target.value); }
    }

    // ------------------------------------------------------------------ start
    var booted = false;
    function init() {
        if (!K.start()) return false;
        if (!booted) {
            booted = true;
            var h = K.hashAddr(), last = K.getLast();
            if (h) openCol(h);
            else if (last) openCol(last, true);
        }
        return true;
    }
    window.NftStudio = {
        init: init,
        show: function () { if (init()) K.refresh(true); },
        open: function (a) { init(); return openCol(a); },
        state: S
    };
    K.routeHash('nft', function () { if (typeof window.setNftMode === 'function') window.setNftMode('studio'); }, openCol);
})();
