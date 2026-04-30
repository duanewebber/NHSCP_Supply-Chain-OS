import { PrismaClient, FacilityType, FacilityTier, MunicipalityType, WarehouseType, ProductCategory } from '@prisma/client'

const prisma = new PrismaClient()

// ─── PROVINCES ───────────────────────────────────────────────────────────────

const PROVINCES = [
  { name: 'Gauteng',        code: 'GP'  },
  { name: 'KwaZulu-Natal',  code: 'KZN' },
  { name: 'Western Cape',   code: 'WC'  },
  { name: 'Eastern Cape',   code: 'EC'  },
  { name: 'Limpopo',        code: 'LP'  },
  { name: 'Mpumalanga',     code: 'MP'  },
  { name: 'Free State',     code: 'FS'  },
  { name: 'North West',     code: 'NW'  },
  { name: 'Northern Cape',  code: 'NC'  },
]

// ─── DISTRICTS ───────────────────────────────────────────────────────────────

const DISTRICTS = [
  // Gauteng (5)
  { name: 'City of Tshwane Metropolitan',          code: 'GT002', provinceCode: 'GP'  },
  { name: 'City of Johannesburg Metropolitan',     code: 'GT011', provinceCode: 'GP'  },
  { name: 'Ekurhuleni Metropolitan',               code: 'GT013', provinceCode: 'GP'  },
  { name: 'West Rand District',                    code: 'DC48',  provinceCode: 'GP'  },
  { name: 'Sedibeng District',                     code: 'DC42',  provinceCode: 'GP'  },
  // KwaZulu-Natal (11)
  { name: 'eThekwini Metropolitan',                code: 'ETH',   provinceCode: 'KZN' },
  { name: 'Amajuba District',                      code: 'DC25',  provinceCode: 'KZN' },
  { name: 'Harry Gwala District',                  code: 'DC43',  provinceCode: 'KZN' },
  { name: 'iLembe District',                       code: 'DC29',  provinceCode: 'KZN' },
  { name: 'King Cetshwayo District',               code: 'DC28',  provinceCode: 'KZN' },
  { name: 'Ugu District',                          code: 'DC21',  provinceCode: 'KZN' },
  { name: 'uMgungundlovu District',                code: 'DC22',  provinceCode: 'KZN' },
  { name: 'uMkhanyakude District',                 code: 'DC27',  provinceCode: 'KZN' },
  { name: 'uMzinyathi District',                   code: 'DC23',  provinceCode: 'KZN' },
  { name: 'uThukela District',                     code: 'DC24',  provinceCode: 'KZN' },
  { name: 'Zululand District',                     code: 'DC26',  provinceCode: 'KZN' },
  // Western Cape (6)
  { name: 'City of Cape Town Metropolitan',        code: 'CPT',   provinceCode: 'WC'  },
  { name: 'Cape Winelands District',               code: 'DC2',   provinceCode: 'WC'  },
  { name: 'Central Karoo District',                code: 'DC5',   provinceCode: 'WC'  },
  { name: 'Garden Route District',                 code: 'DC4',   provinceCode: 'WC'  },
  { name: 'Overberg District',                     code: 'DC3',   provinceCode: 'WC'  },
  { name: 'West Coast District',                   code: 'DC1',   provinceCode: 'WC'  },
  // Eastern Cape (8)
  { name: 'Buffalo City Metropolitan',             code: 'BUF',   provinceCode: 'EC'  },
  { name: 'Nelson Mandela Bay Metropolitan',       code: 'NMA',   provinceCode: 'EC'  },
  { name: 'Amathole District',                     code: 'DC12',  provinceCode: 'EC'  },
  { name: 'Chris Hani District',                   code: 'DC13',  provinceCode: 'EC'  },
  { name: 'Joe Gqabi District',                    code: 'DC14',  provinceCode: 'EC'  },
  { name: 'O.R. Tambo District',                   code: 'DC15',  provinceCode: 'EC'  },
  { name: 'Alfred Nzo District',                   code: 'DC44',  provinceCode: 'EC'  },
  { name: 'Sarah Baartman District',               code: 'DC10',  provinceCode: 'EC'  },
  // Limpopo (5)
  { name: 'Capricorn District',                    code: 'DC35',  provinceCode: 'LP'  },
  { name: 'Mopani District',                       code: 'DC33',  provinceCode: 'LP'  },
  { name: 'Sekhukhune District',                   code: 'DC47',  provinceCode: 'LP'  },
  { name: 'Vhembe District',                       code: 'DC34',  provinceCode: 'LP'  },
  { name: 'Waterberg District',                    code: 'DC36',  provinceCode: 'LP'  },
  // Mpumalanga (3)
  { name: 'Ehlanzeni District',                    code: 'DC32',  provinceCode: 'MP'  },
  { name: 'Gert Sibande District',                 code: 'DC30',  provinceCode: 'MP'  },
  { name: 'Nkangala District',                     code: 'DC31',  provinceCode: 'MP'  },
  // Free State (5)
  { name: 'Mangaung Metropolitan',                 code: 'MAN',   provinceCode: 'FS'  },
  { name: 'Fezile Dabi District',                  code: 'DC20',  provinceCode: 'FS'  },
  { name: 'Lejweleputswa District',                code: 'DC18',  provinceCode: 'FS'  },
  { name: 'Thabo Mofutsanyana District',           code: 'DC19',  provinceCode: 'FS'  },
  { name: 'Xhariep District',                      code: 'DC16',  provinceCode: 'FS'  },
  // North West (4)
  { name: 'Bojanala Platinum District',            code: 'DC37',  provinceCode: 'NW'  },
  { name: 'Dr Kenneth Kaunda District',            code: 'DC40',  provinceCode: 'NW'  },
  { name: 'Dr Ruth Segomotsi Mompati District',    code: 'DC39',  provinceCode: 'NW'  },
  { name: 'Ngaka Modiri Molema District',          code: 'DC38',  provinceCode: 'NW'  },
  // Northern Cape (5)
  { name: 'Frances Baard District',               code: 'DC9',   provinceCode: 'NC'  },
  { name: 'John Taolo Gaetsewe District',          code: 'DC45',  provinceCode: 'NC'  },
  { name: 'Namakwa District',                      code: 'DC6',   provinceCode: 'NC'  },
  { name: 'Pixley ka Seme District',               code: 'DC7',   provinceCode: 'NC'  },
  { name: 'ZF Mgcawu District',                    code: 'DC8',   provinceCode: 'NC'  },
]

// ─── MUNICIPALITIES (key metros + Gauteng selects) ────────────────────────────

const MUNICIPALITIES = [
  // Metros
  { name: 'City of Tshwane',            code: 'TSH',    type: MunicipalityType.METROPOLITAN,            districtCode: 'GT002' },
  { name: 'City of Johannesburg',        code: 'JHB',    type: MunicipalityType.METROPOLITAN,            districtCode: 'GT011' },
  { name: 'Ekurhuleni',                  code: 'EKU',    type: MunicipalityType.METROPOLITAN,            districtCode: 'GT013' },
  { name: 'eThekwini',                   code: 'ETH_M',  type: MunicipalityType.METROPOLITAN,            districtCode: 'ETH'   },
  { name: 'City of Cape Town',           code: 'CPT_M',  type: MunicipalityType.METROPOLITAN,            districtCode: 'CPT'   },
  { name: 'Buffalo City',                code: 'BUF_M',  type: MunicipalityType.METROPOLITAN,            districtCode: 'BUF'   },
  { name: 'Nelson Mandela Bay',          code: 'NMA_M',  type: MunicipalityType.METROPOLITAN,            districtCode: 'NMA'   },
  { name: 'Mangaung',                    code: 'MAN_M',  type: MunicipalityType.METROPOLITAN,            districtCode: 'MAN'   },
  // Gauteng local municipalities
  { name: 'Rand West City',             code: 'GT481',  type: MunicipalityType.LOCAL,                   districtCode: 'DC48'  },
  { name: 'Merafong City',              code: 'GT484',  type: MunicipalityType.LOCAL,                   districtCode: 'DC48'  },
  { name: 'Mogale City',                code: 'GT482',  type: MunicipalityType.LOCAL,                   districtCode: 'DC48'  },
  { name: 'Emfuleni',                   code: 'DC421',  type: MunicipalityType.LOCAL,                   districtCode: 'DC42'  },
  { name: 'Lesedi',                     code: 'DC422',  type: MunicipalityType.LOCAL,                   districtCode: 'DC42'  },
  { name: 'Midvaal',                    code: 'DC423',  type: MunicipalityType.LOCAL,                   districtCode: 'DC42'  },
]

// ─── WAREHOUSES ───────────────────────────────────────────────────────────────

const WAREHOUSES = [
  {
    name: 'Batho Pele Hub — Midrand (Gauteng)',
    code: 'HUB-GP-01',   provinceCode: 'GP',
    address: 'Midrand, Gauteng, South Africa',
    latitude: -25.9908,  longitude: 28.1282,
    type: WarehouseType.REGIONAL_HUB,
    active: true,        totalCapacityCbm: 2000,
  },
  {
    name: 'Batho Pele Hub — Pinetown (KZN)',
    code: 'HUB-KZN-01',  provinceCode: 'KZN',
    address: 'Pinetown, KwaZulu-Natal, South Africa',
    latitude: -29.8179,  longitude: 30.8606,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — Bellville (Western Cape)',
    code: 'HUB-WC-01',   provinceCode: 'WC',
    address: 'Bellville, Western Cape, South Africa',
    latitude: -33.8965,  longitude: 18.6299,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — East London (Eastern Cape)',
    code: 'HUB-EC-01',   provinceCode: 'EC',
    address: 'East London, Eastern Cape, South Africa',
    latitude: -32.9951,  longitude: 27.8649,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — Polokwane (Limpopo)',
    code: 'HUB-LP-01',   provinceCode: 'LP',
    address: 'Polokwane, Limpopo, South Africa',
    latitude: -23.9045,  longitude: 29.4687,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — Bloemfontein (Free State)',
    code: 'HUB-FS-01',   provinceCode: 'FS',
    address: 'Bloemfontein, Free State, South Africa',
    latitude: -29.1210,  longitude: 26.2140,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
]

// ─── RT75-2025 PRODUCTS ──────────────────────────────────────────────────────

const PRODUCTS = [
  {
    name: 'Male Condom (Standard) — Carton of 144',
    sku: 'RT75-MC-STD-144',
    category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025',
    manufacturer: 'Cupid Limited',
    countryOfOrigin: 'India',
    shelfLifeDays: 1825,
    unitOfMeasure: 'CARTON',
    unitsPerCarton: 144,
  },
  {
    name: 'Male Condom (Standard) — Single',
    sku: 'RT75-MC-STD-001',
    category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025',
    manufacturer: 'Cupid Limited',
    countryOfOrigin: 'India',
    shelfLifeDays: 1825,
    unitOfMeasure: 'EACH',
    unitsPerCarton: 1,
  },
  {
    name: 'Female Condom (Standard) — Carton of 100',
    sku: 'RT75-FC-STD-100',
    category: ProductCategory.FEMALE_CONDOM,
    tenderRef: 'RT75-2025',
    manufacturer: 'Cupid Limited',
    countryOfOrigin: 'India',
    shelfLifeDays: 1825,
    unitOfMeasure: 'CARTON',
    unitsPerCarton: 100,
  },
  {
    name: 'Lubricant Sachet — 5ml',
    sku: 'RT75-LUB-5ML',
    category: ProductCategory.LUBRICANT,
    tenderRef: 'RT75-2025',
    manufacturer: 'Cupid Limited',
    countryOfOrigin: 'India',
    shelfLifeDays: 1095,
    unitOfMeasure: 'EACH',
    unitsPerCarton: 500,
  },
]

// ─── 50 GAUTENG PILOT FACILITIES ─────────────────────────────────────────────
// NDoH HFRS names · real approximate coordinates · onboarded: true
// Distribution: ~35 CLINIC, ~10 CHC, ~5 hospitals

type FacilityInput = {
  name: string
  facilityCode: string
  type: FacilityType
  tier: FacilityTier
  districtCode: string
  address: string
  latitude: number
  longitude: number
}

const GAUTENG_FACILITIES: FacilityInput[] = [
  // ── City of Tshwane (GT002) ──────────────────────────────────────────────
  {
    name: 'Kalafong Provincial Tertiary Hospital',
    facilityCode: 'GP-KAL-001',
    type: FacilityType.TERTIARY_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT002',
    address: 'Kalafong Drive, Atteridgeville, Pretoria, 0008',
    latitude: -25.8125, longitude: 27.9258,
  },
  {
    name: 'Tshwane District Hospital',
    facilityCode: 'GP-TDH-002',
    type: FacilityType.DISTRICT_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT002',
    address: 'Dr Savage Road, Capital Park, Pretoria, 0001',
    latitude: -25.7028, longitude: 28.1748,
  },
  {
    name: 'Atteridgeville Community Health Centre',
    facilityCode: 'GP-ATT-003',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Hlabi Street, Atteridgeville, Pretoria, 0008',
    latitude: -25.8047, longitude: 27.9108,
  },
  {
    name: 'Soshanguve Community Health Centre',
    facilityCode: 'GP-SOS-004',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Block H, Soshanguve, Pretoria, 0152',
    latitude: -25.5267, longitude: 28.0875,
  },
  {
    name: 'Laudium Community Health Centre',
    facilityCode: 'GP-LAU-005',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Lenchen Avenue North, Laudium, Pretoria, 0037',
    latitude: -25.8283, longitude: 28.1041,
  },
  {
    name: 'Mamelodi Hospital',
    facilityCode: 'GP-MAM-006',
    type: FacilityType.DISTRICT_HOSPITAL,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Mkhize Street, Mamelodi East, Pretoria, 0122',
    latitude: -25.7098, longitude: 28.4006,
  },
  {
    name: 'Nellmapius Clinic',
    facilityCode: 'GP-NEL-007',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Nellmapius Drive, Nellmapius, Pretoria, 0122',
    latitude: -25.7450, longitude: 28.3525,
  },
  {
    name: 'Mamelodi East Clinic',
    facilityCode: 'GP-MAE-008',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Extension 8, Mamelodi East, Pretoria, 0122',
    latitude: -25.7150, longitude: 28.4150,
  },
  {
    name: 'Zithobeni Clinic',
    facilityCode: 'GP-ZIT-009',
    type: FacilityType.CLINIC,
    tier: FacilityTier.REMOTE,
    districtCode: 'GT002',
    address: 'Zithobeni, Bronkhorstspruit, 1020',
    latitude: -25.7869, longitude: 28.7466,
  },
  {
    name: 'Soshanguve Block H Clinic',
    facilityCode: 'GP-SBH-010',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT002',
    address: 'Block H, Soshanguve, Pretoria, 0152',
    latitude: -25.5317, longitude: 28.0917,
  },
  // ── City of Johannesburg (GT011) ─────────────────────────────────────────
  {
    name: 'Chris Hani Baragwanath Academic Hospital',
    facilityCode: 'GP-CHB-011',
    type: FacilityType.TERTIARY_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT011',
    address: 'Bara Road, Soweto, Johannesburg, 1864',
    latitude: -26.2667, longitude: 27.9333,
  },
  {
    name: 'Helen Joseph Hospital',
    facilityCode: 'GP-HJH-012',
    type: FacilityType.REGIONAL_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT011',
    address: 'Perth Road, Auckland Park, Johannesburg, 2092',
    latitude: -26.1797, longitude: 27.9903,
  },
  {
    name: 'Hillbrow Community Health Centre',
    facilityCode: 'GP-HIL-013',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT011',
    address: 'Esselen Street, Hillbrow, Johannesburg, 2001',
    latitude: -26.1944, longitude: 28.0444,
  },
  {
    name: 'Alexandra Community Health Centre',
    facilityCode: 'GP-ALE-014',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT011',
    address: '3rd Avenue, Alexandra, Johannesburg, 2090',
    latitude: -26.1000, longitude: 28.0917,
  },
  {
    name: 'Lenasia South Community Health Centre',
    facilityCode: 'GP-LEN-015',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT011',
    address: 'Phase 1, Lenasia South, Johannesburg, 1820',
    latitude: -26.3533, longitude: 27.8100,
  },
  {
    name: 'Diepkloof Clinic',
    facilityCode: 'GP-DIE-016',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT011',
    address: 'Zone 3, Diepkloof, Soweto, 1864',
    latitude: -26.2333, longitude: 27.9167,
  },
  {
    name: 'Orlando East Clinic',
    facilityCode: 'GP-ORL-017',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT011',
    address: 'Mooki Street, Orlando East, Soweto, 1804',
    latitude: -26.2450, longitude: 27.8950,
  },
  {
    name: 'Devland Clinic',
    facilityCode: 'GP-DEV-018',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT011',
    address: 'Devland, Soweto, Johannesburg, 1810',
    latitude: -26.2850, longitude: 27.8950,
  },
  {
    name: 'Doornkop Clinic',
    facilityCode: 'GP-DOO-019',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT011',
    address: 'Doornkop, Soweto, Johannesburg, 1864',
    latitude: -26.2617, longitude: 27.8433,
  },
  {
    name: 'Cosmo City Clinic',
    facilityCode: 'GP-COS-020',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT011',
    address: 'Cosmo City, Johannesburg, 2188',
    latitude: -26.0433, longitude: 27.9583,
  },
  // ── Ekurhuleni Metropolitan (GT013) ──────────────────────────────────────
  {
    name: 'Tembisa Provincial Tertiary Hospital',
    facilityCode: 'GP-TEM-021',
    type: FacilityType.TERTIARY_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT013',
    address: 'Hospital Street, Tembisa, Ekurhuleni, 1628',
    latitude: -26.0000, longitude: 28.2167,
  },
  {
    name: 'Thelle Mogoerane Regional Hospital',
    facilityCode: 'GP-TML-022',
    type: FacilityType.REGIONAL_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'GT013',
    address: 'Vosloorus Extension 28, Ekurhuleni, 1475',
    latitude: -26.3717, longitude: 28.2800,
  },
  {
    name: 'Pholosong Hospital',
    facilityCode: 'GP-PHO-023',
    type: FacilityType.DISTRICT_HOSPITAL,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: '1067 Ndaba Street, Tsakane, Brakpan, 1550',
    latitude: -26.3667, longitude: 28.3500,
  },
  {
    name: 'Natalspruit Hospital',
    facilityCode: 'GP-NAT-024',
    type: FacilityType.REGIONAL_HOSPITAL,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Tokoza, Alberton, Ekurhuleni, 1426',
    latitude: -26.3500, longitude: 28.1833,
  },
  {
    name: 'Kempton Park Community Health Centre',
    facilityCode: 'GP-KEM-025',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Pretoria Road, Kempton Park, Ekurhuleni, 1619',
    latitude: -26.1000, longitude: 28.2333,
  },
  {
    name: 'Daveyton Community Health Centre',
    facilityCode: 'GP-DAV-026',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Zone 5, Daveyton, Ekurhuleni, 1520',
    latitude: -26.1333, longitude: 28.4167,
  },
  {
    name: 'Phola Park Community Health Centre',
    facilityCode: 'GP-PPA-027',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Phola Park, Thokoza, Ekurhuleni, 1426',
    latitude: -26.3817, longitude: 28.3583,
  },
  {
    name: 'Boksburg North Clinic',
    facilityCode: 'GP-BOK-028',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Leander Road, Boksburg North, Ekurhuleni, 1459',
    latitude: -26.2167, longitude: 28.2500,
  },
  {
    name: 'Khumalo Clinic',
    facilityCode: 'GP-KHU-029',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Khumalo, Tembisa, Ekurhuleni, 1628',
    latitude: -25.9950, longitude: 28.1983,
  },
  {
    name: 'Etwatwa Clinic',
    facilityCode: 'GP-ETW-030',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'GT013',
    address: 'Etwatwa, Daveyton, Ekurhuleni, 1520',
    latitude: -26.1267, longitude: 28.4433,
  },
  // ── West Rand District (DC48) ─────────────────────────────────────────────
  {
    name: 'Leratong Hospital',
    facilityCode: 'GP-LER-031',
    type: FacilityType.REGIONAL_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'DC48',
    address: 'Chamdor, Krugersdorp, West Rand, 1739',
    latitude: -26.1600, longitude: 27.8317,
  },
  {
    name: 'Krugersdorp District Hospital',
    facilityCode: 'GP-KRU-032',
    type: FacilityType.DISTRICT_HOSPITAL,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Monument Street, Krugersdorp, West Rand, 1739',
    latitude: -26.1000, longitude: 27.7667,
  },
  {
    name: 'Carltonville Community Health Centre',
    facilityCode: 'GP-CAR-033',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Carletonville, West Rand, 2499',
    latitude: -26.3650, longitude: 27.4017,
  },
  {
    name: 'Bekkersdal Community Health Centre',
    facilityCode: 'GP-BEK-034',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Bekkersdal, Westonaria, West Rand, 1779',
    latitude: -26.3500, longitude: 27.6333,
  },
  {
    name: 'Randfontein Community Health Centre',
    facilityCode: 'GP-RAN-035',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Randfontein, West Rand, 1759',
    latitude: -26.2000, longitude: 27.7000,
  },
  {
    name: 'Kagiso Clinic',
    facilityCode: 'GP-KAG-036',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Kagiso, Krugersdorp, West Rand, 1739',
    latitude: -26.1817, longitude: 27.8150,
  },
  {
    name: 'Westonaria Clinic',
    facilityCode: 'GP-WES-037',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Westonaria, West Rand, 1779',
    latitude: -26.3167, longitude: 27.6517,
  },
  {
    name: 'Munsieville Clinic',
    facilityCode: 'GP-MUN-038',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Munsieville, Krugersdorp, West Rand, 1739',
    latitude: -26.1117, longitude: 27.7883,
  },
  {
    name: 'Lawley Clinic',
    facilityCode: 'GP-LAW-039',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Lawley, Lenasia, West Rand, 1820',
    latitude: -26.3317, longitude: 27.8483,
  },
  {
    name: 'Dobsonville Clinic',
    facilityCode: 'GP-DOB-040',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC48',
    address: 'Dobsonville, Soweto, West Rand, 1863',
    latitude: -26.2083, longitude: 27.8533,
  },
  // ── Sedibeng District (DC42) ──────────────────────────────────────────────
  {
    name: 'Sebokeng Hospital',
    facilityCode: 'GP-SEB-041',
    type: FacilityType.REGIONAL_HOSPITAL,
    tier: FacilityTier.PRIORITY,
    districtCode: 'DC42',
    address: 'Sebokeng, Emfuleni, Sedibeng, 1983',
    latitude: -26.5800, longitude: 27.8000,
  },
  {
    name: 'Kopanong Hospital',
    facilityCode: 'GP-KOP-042',
    type: FacilityType.DISTRICT_HOSPITAL,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Hospital Street, Vereeniging, Sedibeng, 1930',
    latitude: -26.5350, longitude: 27.8550,
  },
  {
    name: 'Heidelberg Hospital',
    facilityCode: 'GP-HEI-043',
    type: FacilityType.DISTRICT_HOSPITAL,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Hospital Road, Heidelberg, Lesedi, 1441',
    latitude: -26.5133, longitude: 28.3567,
  },
  {
    name: 'Evaton Community Health Centre',
    facilityCode: 'GP-EVA-044',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Evaton West, Emfuleni, Sedibeng, 1984',
    latitude: -26.5367, longitude: 27.8050,
  },
  {
    name: 'Vanderbijlpark Community Health Centre',
    facilityCode: 'GP-VAN-045',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Vanderbijlpark, Emfuleni, Sedibeng, 1911',
    latitude: -26.7067, longitude: 27.8417,
  },
  {
    name: 'Sharpeville Clinic',
    facilityCode: 'GP-SHA-046',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Sharpeville, Emfuleni, Sedibeng, 1930',
    latitude: -26.5517, longitude: 27.7983,
  },
  {
    name: 'Bophelong Clinic',
    facilityCode: 'GP-BOP-047',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Bophelong, Vanderbijlpark, Sedibeng, 1911',
    latitude: -26.6700, longitude: 27.8200,
  },
  {
    name: 'Meyerton Clinic',
    facilityCode: 'GP-MEY-048',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Meyerton, Midvaal, Sedibeng, 1961',
    latitude: -26.5600, longitude: 28.0100,
  },
  {
    name: 'Lester Mntambo Community Health Centre',
    facilityCode: 'GP-LMN-049',
    type: FacilityType.COMMUNITY_HEALTH_CENTRE,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Boipatong, Vanderbijlpark, Sedibeng, 1911',
    latitude: -26.6800, longitude: 27.8483,
  },
  {
    name: 'Tshepong Clinic',
    facilityCode: 'GP-TSH-050',
    type: FacilityType.CLINIC,
    tier: FacilityTier.STANDARD,
    districtCode: 'DC42',
    address: 'Tshepong, Sebokeng, Sedibeng, 1983',
    latitude: -26.5900, longitude: 27.8133,
  },
]

// ─── MAIN ────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🌱 Seeding NHSCP database...\n')

  // Provinces
  for (const p of PROVINCES) {
    await prisma.province.upsert({
      where: { code: p.code },
      update: { name: p.name },
      create: p,
    })
  }
  console.log(`✓ ${PROVINCES.length} provinces seeded`)

  // Build province lookup map
  const provinces = await prisma.province.findMany()
  const provinceByCode = Object.fromEntries(provinces.map(p => [p.code, p]))

  // Districts
  for (const d of DISTRICTS) {
    const province = provinceByCode[d.provinceCode]
    if (!province) throw new Error(`Province not found: ${d.provinceCode}`)
    await prisma.district.upsert({
      where: { code: d.code },
      update: { name: d.name, provinceId: province.id },
      create: { name: d.name, code: d.code, provinceId: province.id },
    })
  }
  console.log(`✓ ${DISTRICTS.length} districts seeded`)

  // Build district lookup map
  const districts = await prisma.district.findMany()
  const districtByCode = Object.fromEntries(districts.map(d => [d.code, d]))

  // Municipalities
  for (const m of MUNICIPALITIES) {
    const district = districtByCode[m.districtCode]
    if (!district) throw new Error(`District not found: ${m.districtCode}`)
    await prisma.municipality.upsert({
      where: { code: m.code },
      update: { name: m.name, type: m.type, districtId: district.id },
      create: { name: m.name, code: m.code, type: m.type, districtId: district.id },
    })
  }
  console.log(`✓ ${MUNICIPALITIES.length} municipalities seeded`)

  // Warehouses
  for (const w of WAREHOUSES) {
    const province = provinceByCode[w.provinceCode]
    if (!province) throw new Error(`Province not found: ${w.provinceCode}`)
    await prisma.warehouse.upsert({
      where: { code: w.code },
      update: {
        name: w.name,
        provinceId: province.id,
        address: w.address,
        latitude: w.latitude,
        longitude: w.longitude,
        type: w.type,
        active: w.active,
        totalCapacityCbm: w.totalCapacityCbm ?? null,
      },
      create: {
        name: w.name,
        code: w.code,
        provinceId: province.id,
        address: w.address,
        latitude: w.latitude,
        longitude: w.longitude,
        type: w.type,
        active: w.active,
        totalCapacityCbm: w.totalCapacityCbm ?? null,
      },
    })
  }
  const activeCount = WAREHOUSES.filter(w => w.active).length
  console.log(`✓ ${WAREHOUSES.length} warehouse hubs seeded (${activeCount} active)`)

  // Products
  for (const p of PRODUCTS) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: p,
      create: p,
    })
  }
  console.log(`✓ ${PRODUCTS.length} RT75-2025 products seeded`)

  // Facilities
  for (const f of GAUTENG_FACILITIES) {
    const district = districtByCode[f.districtCode]
    if (!district) throw new Error(`District not found: ${f.districtCode}`)
    await prisma.healthFacility.upsert({
      where: { facilityCode: f.facilityCode },
      update: {
        name: f.name,
        type: f.type,
        tier: f.tier,
        districtId: district.id,
        address: f.address,
        latitude: f.latitude,
        longitude: f.longitude,
        onboarded: true,
        active: true,
      },
      create: {
        name: f.name,
        facilityCode: f.facilityCode,
        type: f.type,
        tier: f.tier,
        districtId: district.id,
        address: f.address,
        latitude: f.latitude,
        longitude: f.longitude,
        onboarded: true,
        active: true,
      },
    })
  }
  console.log(`✓ ${GAUTENG_FACILITIES.length} Gauteng pilot facilities seeded`)

  console.log('\n✅ Seeding complete.')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
