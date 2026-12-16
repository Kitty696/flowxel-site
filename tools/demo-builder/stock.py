# Free-licence Unsplash photos (hotlinked, per Unsplash licence) used only when a business has no Google photos.
U = lambda i: 'https://images.unsplash.com/' + i
STOCK = {
 'Electrician': ['photo-1621905251189-08b45d6a269e','photo-1758101755915-462eddc23f57','photo-1660330589693-99889d60181e','photo-1682345262055-8f95f3c513ea'],
 'Painter': ['photo-1717281234297-3def5ae3eee1','photo-1652829069834-2c05031199c5','photo-1554995207-c18c203602cb','photo-1560184897-ae75f418493e'],
 'Builder and carpenter': ['photo-1505798577917-a65157d3320a','photo-1772442198624-4fc4d7281e89','photo-1517581177682-a085bb7ffb15','photo-1786053538161-501fbdd89629'],
 'Plumber': ['photo-1749532125405-70950966b0e5','photo-1676210134188-4c05dd172f89','photo-1542013936693-884638332954','photo-1676210133055-eab6ef033ce3'],
 'Cabinet maker': ['photo-1771888703722-ee7ad9143a67','photo-1600489000022-c2086d79f9d4','photo-1602028915047-37269d1a73f7','photo-1771371282665-545256b20dca'],
 'Landscaping': ['photo-1784293449032-200db587788c','photo-1734079692079-aae7e24a7035','photo-1778869290979-6f09567a0eee','photo-1734079692160-fcbe4be6ab96'],
 'Lawn and garden': ['photo-1734303023491-db8037a21f09','photo-1668120089662-42642838cfef','photo-1783451439661-152793447cbf','photo-1734079692160-fcbe4be6ab96'],
 'Roofing': ['photo-1635424824849-1b09bdcc55b1','photo-1763665814538-8ba04597286c','photo-1780445392484-5fb7d5610708','photo-1726589004565-bedfba94d3a2'],
 'Mechanic': ['photo-1625047509248-ec889cbff17f','photo-1615906655593-ad0386982a0f','photo-1775590766345-c117265f0c1b','photo-1645445522156-9ac06bc7a767'],
 'Bathroom and tiling': ['photo-1620626011761-996317b8d101','photo-1629079447777-1e605162dc8d','photo-1781445781804-dff17e05bd53','photo-1523350165414-082d792c4bcc'],
 'Concreter': ['photo-1771366260867-7e07094579d7','photo-1759355787121-eaef014a501d','photo-1781637202423-33ec5b47e52e','photo-1600456899121-68eda5705257'],
 'Cleaner': ['photo-1758273238415-01ec03d9ef27','photo-1740657254989-42fe9c3b8cce','photo-1585421514284-efb74c2b69ba','photo-1773579305267-8d75e0af5be4'],
 'Handyman and maintenance': ['photo-1513467535987-fd81bc7d62f8','photo-1562259929-b4e1fd3aef09','photo-1765518440022-10242cc86895','photo-1505798577917-a65157d3320a'],
 'Fencing': ['photo-1783002933106-273634f7b33e','photo-1583805978118-ba9a81ac1399','photo-1601042860368-debed90085e0','photo-1508263073532-98ed924de82d'],
 'Dog groomer': ['photo-1772437883387-8076cf660c65','photo-1561037404-61cd46aa615b','photo-1534361960057-19889db9621e','photo-1588943211346-0908a1fb0b01'],
 'Air conditioning': ['photo-1759772238012-9d5ad59ae637','photo-1761330440311-16e160cad236','photo-1762341123870-d706f257a12e','photo-1718203862467-c33159fdc504'],
 'Pressure cleaning': ['photo-1677956787377-a0f32c0974af','photo-1581883579507-019c44b711cb','photo-1718152521364-b9655b8a7926'],
 'Car detailing': ['photo-1780558852670-3f49298ecc1f','photo-1761312834150-4beefff097a7','photo-1633014041037-f5446fb4ce99','photo-1567808291548-fc3ee04dbcf0'],
 'Sheds': ['photo-1780445392484-5fb7d5610708','photo-1726589004565-bedfba94d3a2','photo-1505798577917-a65157d3320a'],
 'Plastering and rendering': ['photo-1768839725085-829e6ac7ac26','photo-1517581177682-a085bb7ffb15','photo-1717281234297-3def5ae3eee1'],
 'Flooring and coatings': ['photo-1554995207-c18c203602cb','photo-1786053538161-501fbdd89629','photo-1600456899121-68eda5705257'],
 'Removalist': ['photo-1554995207-c18c203602cb','photo-1786053538161-501fbdd89629'],
 'Pest control': ['photo-1560184897-ae75f418493e','photo-1554995207-c18c203602cb'],
 'Earthmoving': ['photo-1759355787121-eaef014a501d','photo-1771366260867-7e07094579d7'],
}
def stock(trade, w=1600, h=1000):
    from trades import ALIASES
    ids = STOCK.get(ALIASES.get(trade, trade)) or STOCK['Handyman and maintenance']
    return [U(i) + f'?auto=format&fit=crop&w={w}&h={h}&q=70' for i in ids]
