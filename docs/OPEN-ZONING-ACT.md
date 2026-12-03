# The Open and Simple Zoning Act

**A proposed California bill: a discussion draft, not introduced.**

This draft has two parts that can be passed separately:

- **Part 1, Open Zoning (Articles 1–5, 7–8).** Every city and county publishes all of its land-use rules in one state registry and one standard, machine-readable format. A rule that isn't published there can't be enforced. This is the small first step.
- **Part 2, Simple Zoning (Article 6).** Seven zoning districts defined by the state, on the Japanese model. Uses are cumulative. Buildings are limited by envelope (height, floor area and coverage) and not by unit counts. Local overlay districts are abolished. One section of Part 2, ending apartment bans, rests on the state's fair housing law (Gov. Code § 8899.50). It takes effect earlier and stands on its own.

Each provision answers a problem this project ran into while reading California's zoning by machine. The Appendix maps every one of those problems to the section that fixes it. Text in *[brackets]* is a policy number for the author to set. Section numbers are provisional, and Legislative Counsel would assign the final ones. Drafter's notes are not part of the bill.

---

## Legislative Counsel's Digest (draft)

Existing law, the Planning and Zoning Law, requires each city and county to adopt a general plan and allows it to adopt zoning ordinances. Most of the zoning provisions do not apply to charter cities (Gov. Code § 65803). Existing law requires each city and county to post its zoning ordinances and development standards on its website (Gov. Code § 65940.1). It does not require any particular format, nor require that the posted material be complete, current, readable by software, or consistent with the zoning map. It also does not require that the map and the text agree with each other.

This bill would:

1. Create the **California Zoning Registry**, run by the Department of Housing and Community Development (HCD). It would be the single, free, open, machine-readable source for every zoning map, development standard, use regulation, and local land-use instrument in the state, along with the parcel base map they apply to.
2. Require every city, county, and city and county, including charter cities, to publish all of its land-use regulations in the Registry in a standard schema. That includes a **Parcel Standards Record** stating the effective rules for each parcel after every overlay, plan, and condition has been applied.
3. Provide that a land-use regulation not published in the Registry in conforming form is **unenforceable**. A conflict between the Registry and any other text is resolved in favor of the housing development project. An applicant may rely on the Registry as of the date of application.
4. Require state agencies to publish in the Registry every map and finding that determines whether a state housing law applies to a site.
5. Beginning *[January 1, 2029]*, require every local agency that permits a single-unit dwelling on a parcel to permit, by right, a multifamily building of the same size there. The bill would declare that a zoning regulation prohibiting this is an action materially inconsistent with the duty to affirmatively further fair housing (Gov. Code § 8899.50).
6. *(Part 2)* Replace local zoning districts with seven statewide districts. Uses would be cumulative and permitted by right. Development would be regulated by height, floor area ratio, and lot coverage chosen from statewide menus. The bill would prohibit overlay districts, planned development and specific-plan zones, parcel-specific conditions, density limits, minimum unit sizes, and parking minimums. Conversion could never reduce what a parcel allows.
7. Provide for enforcement by HCD and the Attorney General, and give any person a right of action with attorney's fees.

By imposing new duties on local agencies, the bill would create a state-mandated local program. Local agencies have authority to levy fees sufficient to pay for those duties, so no reimbursement is required (Gov. Code § 17556(d)).

---

## The people of the State of California do enact as follows:

### SECTION 1. Findings and declarations

The Legislature finds and declares all of the following:

(a) California's housing shortage is a matter of statewide concern, as the Legislature has repeatedly found (Gov. Code §§ 65589.5(a), 65913.1, 66300). The rules that decide what may be built on each parcel of land are among the largest causes of that shortage. Those rules are also among the least accessible laws in the state.

(b) A Californian who wants to know what may be built on a parcel faces the following obstacles. Each was documented in 2026 while the state's zoning was read systematically across 47 counties and several hundred cities:

1. **The law itself is behind a wall.** Most cities' municipal codes are hosted by private code publishers that answer automated reading with bot challenges. Many cities' own websites answer with "Access Denied" or a challenge page. One city clerk's server would not serve an adopted ordinance to software. The Legislature's own statute website blocks automated requests. Local laws are public law, and nobody owns them (*Georgia v. Public.Resource.Org, Inc.* (2020) 590 U.S. 255). Even so, the public has been made to pass a test to read them.
2. **Maps and text disagree.** Cities adopted new zoning codes while their maps kept the old zone names. Some published two sets of districts on the same map without saying which governs. Others published general plan designations or zone "categories" in place of zones. One city's map put a regional shopping mall in a residential zone that the city's own filings contradict. Several maps were working drafts that still carried review notes.
3. **Maps go stale, move, or are never published.** Zoning maps were found years out of date. Some were republished under a new name with each update, so links to the old one silently stopped changing. Others had no date at all. Some covered only part of the city, some sat behind a login, some carried expired security certificates, and some had servers that never answered. Some cities' servers refused to be read by any website other than their own. Many cities publish no zoning map at all, so the only copies were made by consultants, university students, or other agencies. At least one county answered repeated reading with a bot challenge.
4. **The numbers aren't published as numbers.** Almost no city publishes its height, density, floor area, setback, or lot-coverage limits as data. Where they are published at all, they sit in PDF tables, summary charts that disclaim being the law, or housing elements several years out of date. Standards are often written so that no single figure exists ("20 percent of lot depth, not to exceed 25 feet"). Some depend on maps that are never published, on "prevailing" conditions on neighboring lots, or on alternative "flexible" standards.
5. **Layers upon layers.** A single parcel's rules may come from a base zone, a height district, one or more overlay districts, a specific plan, a community standards district, a planned development ordinance, and a parcel-specific "Q" condition or "D" limitation. Those rules may also depend on a general plan designation and a density suffix. No single document says what the result is. The government that wrote the rules often does not publish which parcels each layer covers.
6. **Housing programs are not published per parcel.** Inclusionary requirements vary by submarket areas that are not mapped. Local density bonus provisions remain on the books after state law has superseded them. Local ordinances that modify state housing laws have been adopted without any published list of the parcels they affect.
7. **State data has the same problems.** State findings on local ordinances were published only through an interactive dashboard that software can't read. Statewide datasets that determine eligibility under state law were published only as PDFs, spreadsheets, or behind a login, a CAPTCHA, or a noncommercial license. Some datasets the law relies on have no public map at all. Several counties publish no current parcel map of their own, and assessors use incompatible land-use codes.

(c) Each of these obstacles raises the cost of building homes and favors those who can pay consultants to interpret the rules. It also lets local agencies apply standards that no applicant could have known in advance. Opaque land-use law harms every person in the state.

(d) Complexity is itself the harm. A system of hundreds of local zone types, each modified by overlays and plans, cannot be understood by the public, applied consistently by staff, or checked by software. Japan sets its zoning use districts in national law: thirteen of them, with uses that accumulate from the most restrictive district to the least. Municipalities may only draw them on a map and choose a parcel's floor-area and coverage limits from national menus. A Japanese landowner can learn what may be built from a map and a short table. Californians deserve the same.

(e) Every city, including a charter city, and every county has a mandatory duty to administer its programs and activities relating to housing and community development in a manner that affirmatively furthers fair housing. Each must also take no action materially inconsistent with that duty (Gov. Code § 8899.50(a)(2)(B), (b)). Zoning that allows a detached house on a parcel but forbids an apartment building of the same size there does two things. It sets a minimum price of entry to a neighborhood: the price of a whole house and lot. It also preserves the patterns of segregation that such zoning was adopted to create. Section 8899.50(d) leaves the choice of particular actions to each agency. This act therefore names one action as materially inconsistent with the duty: prohibiting multifamily housing where single-unit housing is permitted.

(f) This act addresses a matter of statewide concern and is not a municipal affair, as that term is used in Section 5 of Article XI of the California Constitution. The Legislature has already applied the duty to affirmatively further fair housing to charter cities by name. This act's provisions apply to all cities, including charter cities, notwithstanding Section 65803 of the Government Code.

---

### SECTION 2. Chapter [4.4] (commencing with Section [65999.10]) is added to Division 1 of Title 7 of the Government Code, to read:

## CHAPTER [4.4]. OPEN AND SIMPLE ZONING

### Article 1. General Provisions

**[65999.10]. Title.** This chapter may be cited as the Open and Simple Zoning Act.

**[65999.11]. Definitions.** For purposes of this chapter:

(a) **"Department"** means the Department of Housing and Community Development.

(b) **"Local agency"** means a city, including a charter city, a county, or a city and county.

(c) **"Registry"** means the California Zoning Registry established by Section [65999.20].

(d) **"Land-use regulation"** means any provision of local law or of a local land-use instrument that regulates the use of land, or the location, size, height, bulk, density, number of units, design, setback, coverage, parking, affordability, or demolition of buildings, on a parcel. It includes, without limitation, all of the following:
  1. a zoning ordinance, zoning map, and zoning district;
  2. an overlay, combining, supplemental, floating, height, or special district;
  3. a specific plan, master plan, precise plan, community plan, or area plan to the extent it regulates development on a parcel;
  4. a planned development, planned unit development, or similar ordinance;
  5. a community standards district, setback district, or similar instrument;
  6. a condition, limitation, or qualification applied to one or more parcels by ordinance, such as a "Q," "T," or "D" condition;
  7. a general plan land use designation, to the extent a parcel's allowed use or intensity depends on it;
  8. an inclusionary housing requirement, local density bonus provision, or affordable housing overlay;
  9. any local ordinance, plan, or resolution adopted under a state law that changes how that state law applies to a parcel, including an ordinance or plan adopted under Sections 65912.160 and 65912.161;
  10. a local historic designation;
  11. any objective design standard.

(e) **"Parcel"** means a legal parcel identified by an assessor's parcel number in the parcel base established by Section [65999.23].

(f) **"Parcel Standards Record"** means the record described in Section [65999.31].

(g) **"Conforming form"** means published in the Registry in compliance with the schema adopted under Section [65999.22], and accepted by the Registry's validation under Section [65999.24].

(h) **"Housing development project"** has the meaning given in Section 65589.5(h)(2).

(i) **"Objective"** has the meaning given in Section 65589.5(h)(8).

(j) **"Compliance date"** means *[January 1, 2030]*.

**[65999.12]. Application.**

(a) This chapter applies to every local agency, including a charter city, notwithstanding Section 65803 or any charter provision.

(b) In the coastal zone, a local agency shall submit any amendment to its local coastal program that this chapter requires on or before the dates this chapter sets. The California Coastal Commission shall act on any amendment that does no more than carry out this chapter within *[90]* days. It may not deny the amendment, or require changes to it, except to conform it to a policy of Chapter 3 (commencing with Section 30200) of the Coastal Act that the amendment would violate.

(c) Nothing in this chapter reduces any right granted by any other state law, including Sections 65852.21, 65912.100 to 65912.140, 65912.155 to 65912.162, 65913.4, 65915, 66499.41, and 65589.5.

**[65999.13]. Interpretation.** This chapter shall be interpreted and applied to give the fullest possible weight to public access to land-use regulations and to the production of housing, consistent with Section 65589.5(a)(2)(L).

---

### Article 2. The California Zoning Registry

**[65999.20]. Establishment.**

(a) The department, in consultation with the Department of Technology and the Governor's Office of Land Use and Climate Innovation, shall establish and operate the California Zoning Registry no later than *[January 1, 2029]*.

(b) The Registry shall be the single authoritative statewide source for all of the following:
  1. every local agency's land-use regulations;
  2. every local agency's Parcel Standards Records;
  3. the statewide parcel base;
  4. the state data described in Article 5.

(c) The department may contract to build or host the Registry. A contractor acquires no right in the Registry or its contents. A contract may not limit public access in any way this article forbids.

**[65999.21]. Public access.** The Registry, and every website, service, or file through which a local agency publishes a land-use regulation, shall meet all of the following requirements:

(a) **Free and open.**
  1. Access is free of charge and requires no account, login, registration, key, or agreement to terms.
  2. All contents are dedicated to the public domain, or published under a license that places no restriction on use, including commercial use. No copyright or database right may be asserted in any land-use regulation or in data describing one (see *County of Santa Clara v. Superior Court* (2009) 170 Cal.App.4th 1301).

(b) **Readable by software.**
  1. The Registry offers a documented application programming interface that conforms to an open standard for geographic data, such as OGC API – Features, and a complete bulk download of the current data and of every past version.
  2. It may not use a CAPTCHA, a bot challenge, browser fingerprinting, or any other measure that refuses or delays automated requests made in good faith.
  3. Any rate limit may be no stricter than *[10]* requests per second from one client. A client that exceeds it is told so with a standard response, not blocked.
  4. It shall allow requests from web pages on any origin, by sending the appropriate cross-origin resource sharing headers for all origins.
  5. It shall use a valid, unexpired security certificate.

(c) **Stable.**
  1. Each dataset and each record has a permanent identifier and a permanent address that do not change when its contents are updated.
  2. A local agency shall not publish a revised regulation as a new dataset at a new address in place of updating the existing one.
  3. The Registry keeps every version of every record permanently, with the dates it was published and in effect. Any person may retrieve the rules in effect on any parcel on any past date.

(d) **Reliable.** The Registry shall be available at least *[99.5]* percent of each month, and shall publish its availability.

(e) **Change notice.** The Registry publishes a machine-readable feed of every change, by jurisdiction. It also lets any person subscribe to changes for a jurisdiction or parcel.

(f) **Formats.**
  1. Data is published in open, nonproprietary formats, such as GeoJSON, CSV, and JSON validated against a published schema.
  2. A document is published as text, in HTML or a similarly structured open format, in addition to any PDF.
  3. No data may be published only as an image, a PDF, a spreadsheet requiring proprietary software, or an interactive dashboard.

**[65999.22]. The schema.**

(a) The department shall adopt the Registry schema no later than *[July 1, 2028]*, after at least two public workshops and a 45-day comment period. The schema shall include at least the elements in Schedule A.

(b) The schema shall use a single controlled vocabulary for districts, uses, measures, units, and statuses. It shall identify each local agency by its Census Bureau geographic identifier, and each parcel by county and assessor's parcel number. Places that share a name are never confused.

(c) The schema shall express every development standard as one of the following:
  1. a number with a unit;
  2. an explicit statement that no limit exists;
  3. a formula composed only of numbers, published parcel attributes (such as lot area, lot width, lot depth, or street frontage), and arithmetic, minimum, maximum, and rounding operations defined in the schema.

(d) The department shall version the schema. It may revise the schema no more than once each year, with at least 12 months' notice. Each revision shall publish a lossless conversion from the prior version, which the department applies to existing records.

(e) The adoption of the schema is exempt from Chapter 3.5 (commencing with Section 11340) of Part 1 of Division 3 of Title 2.

**[65999.23]. The statewide parcel base.**

(a) No later than *[July 1, 2029]*, and at least weekly after that, each county assessor shall publish to the Registry the county's current parcel boundaries. Each parcel shall include its assessor's parcel number, situs address, area, existing-use code, number of dwelling units, and date last changed.

(b) Existing use shall be coded using a single statewide list that the department adopts with the State Board of Equalization. Each county may keep its own codes as well, published with a crosswalk to the statewide list.

(c) A county shall not publish owner names or other personal information under this section.

(d) Every Parcel Standards Record, and every determination of whether a parcel lies within a mapped area under this chapter, shall use the parcel base.

**[65999.24]. Validation.** The Registry shall automatically validate each submission. It shall reject any submission that fails any of the following tests, and publish the reason:

(a) **Coverage.** Every parcel in the local agency's jurisdiction has exactly one current Parcel Standards Record. The zoning map covers the entire jurisdiction, with no gaps or overlaps.

(b) **Agreement.** Every district on the map is defined in the agency's regulations, and every district defined in the regulations either appears on the map or is marked as unused.

(c) **Completeness.** Every standard is expressed in a form allowed by Section [65999.22]\(c). A standard published only as prose is not accepted.

(d) **Adoption.** Each record cites the adopting ordinance or resolution, its number, the date adopted, and the date effective. Each such instrument is published as the complete, signed text the legislative body adopted. A draft, a summary, or an incomplete copy is not accepted.

(e) **Status.** Each record has exactly one status: in effect, adopted but not yet effective, or superseded. Proposals and drafts may be published only in a separate, clearly labeled dataset that has no legal effect.

---

### Article 3. Duties of Local Agencies

**[65999.30]. What must be published.** No later than the compliance date, each local agency shall publish all of the following to the Registry, in conforming form:

(a) Its zoning map and the definition of every zoning district.

(b) Every land-use regulation, and a map of every area to which any land-use regulation applies other than jurisdiction-wide. This includes every overlay, specific plan, community plan, planned development, community standards district, and parcel-specific condition.

(c) Its general plan land use map, and the designation's allowed uses and intensities where a parcel's development depends on them.

(d) Its use regulations, stated for each district using the statewide use vocabulary. Each use shall be marked permitted by right, permitted with a discretionary permit, or prohibited. Every form of residential use shall be stated separately: single-unit, two to four units, five or more units, mixed use, and residential as the sole use of a site.

(e) Its inclusionary housing requirements, if any, and the parcels to which each applies. For each requirement, it shall state the project size at which it begins, each way of complying, and the percentage of units required at each income level.

(f) Any local density bonus provision, incentive or concession menu, or alternative development standards.

(g) Every ordinance, plan, or resolution adopted under a state law that changes how that state law applies, with the exact parcels it affects. This includes an ordinance or plan adopted under Section 65912.160 or 65912.161.

(h) Every local historic designation, and the parcels it covers.

(i) The complete current text of its municipal or county code, general plan, and every specific plan, in the form required by Section [65999.34].

**[65999.31]. The Parcel Standards Record.**

(a) For every parcel, the local agency shall publish a Parcel Standards Record. The Record states the land-use regulations that apply to the parcel after every district, overlay, plan, designation, and condition has been applied. It includes all of the following:
  1. the base district;
  2. each other instrument that applies;
  3. the uses permitted;
  4. maximum and minimum density, if any;
  5. height and stories;
  6. floor area ratio;
  7. lot coverage;
  8. front, side, and rear setbacks;
  9. minimum lot size, width, and depth for subdivision;
  10. required parking;
  11. open space;
  12. inclusionary requirements;
  13. any other limit on development that the agency enforces.

(b) Where the agency applies different standards to different portions of one parcel, the Record shall map each portion and state the standards that apply to it.

(c) Where alternative sets of standards are available, the Record shall state each set and the objective conditions for using it. Examples are a "flexible" or incentive standard, or a standard for projects that include affordable units.

(d) The Record shall cite, for each standard, the provision of the agency's regulations from which it comes.

(e) The planning director, or the director's designee, shall certify the Records as accurate on publication and on every update.

(f) A local agency need not compute a value that depends only on the project, such as a fee based on a project's floor area. It shall instead publish the formula.

**[65999.32]. Standards must be objective and computable.**

(a) Each standard shall be expressed as described in Section [65999.22]\(c).

(b) Where a standard varies by location, the local agency shall publish a map of the areas where each value applies. A range of values, without that map, does not satisfy this section.

(c) Where no limit exists, the record shall say so expressly. Silence does not mean no limit.

(d) A standard shall state any rounding rule that applies to it.

(e) A standard that depends on the existing or prevailing condition of other parcels, on compatibility, on character, or on any judgment is not objective. It may not be published or enforced. Examples are a "prevailing" setback or an "average of adjacent buildings" height.

**[65999.33]. Amendments take effect only when published.**

(a) A land-use regulation, or an amendment to one, adopted after the compliance date shall not take effect until the date it is published in the Registry in conforming form.

(b) The local agency shall adopt the conforming data together with the ordinance or resolution, as part of the same legislative act. It shall publish the data within *[10]* days after adoption.

(c) A regulation adopted but not published within *[60]* days after adoption is void.

(d) Within *[180]* days after a state law takes effect that supersedes a local regulation, in whole or in part, the local agency shall amend its Registry records to conform. Until it does, the Registry shall show the state law's figure on each affected record. Examples are a density bonus table or an inclusionary percentage.

(e) When any person reports an error in a Parcel Standards Record, the local agency shall correct it, or publish its reason for not doing so, within *[30]* days.

**[65999.34]. The text of the law.**

(a) A local agency shall publish the complete, current, consolidated text of its code, general plan, and specific plans in the Registry. The publication shall meet every requirement of Section [65999.21]. It may also publish elsewhere.

(b) A contract under which a local agency's code is compiled, hosted, or published by another person shall not restrict the public's right to read, copy, download, or republish the code by any means, including automated means. Any contract term that does so is void as against public policy.

(c) A local agency's website that publishes a public record, including any land-use regulation, agenda, staff report, adopted ordinance, or housing element, shall not use a CAPTCHA or bot challenge, or block or delay automated requests made in good faith, for that record.

**[65999.35]. Other local publications.** A local agency may continue to publish land-use regulations on its own website or map service. If it does, that publication shall meet the requirements of Section [65999.21] and identify the Registry as the authoritative source. Where it conflicts with the Registry, the Registry governs.

**[65999.36]. Responsibility.** A local agency is responsible for the accuracy and timeliness of its Registry records, whether it prepares them itself or through a consultant, another agency, or a vendor.

---

### Article 4. Legal Effect

**[65999.40]. Unpublished regulations are unenforceable.** On and after the compliance date, a local agency shall not apply a land-use regulation that is not published in the Registry in conforming form, or apply one other than as stated in the parcel's Parcel Standards Record, for any of the following purposes:
  1. to deny, condition, or reduce the density or size of any development project;
  2. to determine whether a project is eligible for any ministerial or streamlined approval;
  3. to determine whether a project is consistent with applicable standards under Section 65589.5;
  4. to determine whether a site qualifies under any state housing law.

**[65999.41]. Conflicts.**

(a) If a Parcel Standards Record conflicts with any other statement of a local agency's regulations, the statement more favorable to a housing development project governs that project. For any other project, the Parcel Standards Record governs.

(b) If a zoning designation conflicts with the general plan designation for the same parcel, the designation that allows more housing governs a housing development project, notwithstanding Section 65860. The local agency shall resolve the conflict within one year.

**[65999.42]. Reliance and vesting.**

(a) The Registry shall issue, on request and free of charge, a certified, time-stamped snapshot of a parcel's Parcel Standards Record. The snapshot shall carry a unique identifier and a cryptographic fingerprint.

(b) A project applicant may rely on a snapshot issued on or before the date of a preliminary application under Section 65941.1, or of a complete application. The rules it states apply to the project to the same extent, and for the same period, as the ordinances, policies, and standards that apply under Section 65589.5(o).

(c) A certified snapshot is admissible in any proceeding as evidence of the land-use regulations in effect on the parcel on its date.

**[65999.43]. Sites partly within a mapped area.**

(a) For purposes of any state housing law that excludes, or treats differently, a site located within a mapped area, a site is within the area only if more than one-half of its area lies within it, unless that law provides otherwise. Examples are a very high fire hazard severity zone, a flood zone, an earthquake fault zone, or a transit-oriented development zone.

(b) The Registry shall publish, for every parcel, the share of its area within each mapped area described in Article 5.

**[65999.44]. Unmapped instruments do not apply.** A local ordinance, plan, or resolution that would change how a state housing law applies to a parcel has no effect on that parcel until it is published in the Registry with a map of the parcels it affects.

**[65999.45]. No test without a map.** This section applies where a state housing law's application to a site depends on a geographic condition, and the state or regional agency responsible for mapping that condition has not published a map of it to the Registry under Article 5. In that case, the condition shall be determined in the manner more favorable to the housing development project. A local agency may overcome that determination only with substantial evidence specific to the site.

> *Drafter's note: [65999.45] is the most aggressive provision in Part 1. It gives state and regional agencies a strong reason to publish. Examples of such conditions are whether a site is in a very low vehicle travel area, a high-resource area, or on a hazardous-waste list.*

---

### Article 5. Duties of State and Regional Agencies

**[65999.50]. State data on which housing law depends.** No later than the compliance date, each agency named below shall publish to the Registry, in conforming form, and keep current, each of the following. Each shall be maintained by the agency named, under Section [65999.21], and not only as a PDF, workbook, or dashboard:

(a) **HCD.**
  1. Each housing element compliance determination.
  2. The full text and structured findings of each letter reviewing a local ordinance or plan, with the parcels it affects.
  3. Default densities under Section 65583.2.
  4. The housing element sites inventory under Section 65583.3.
  5. Annual progress report data.

(b) **Metropolitan planning organizations, and Caltrans where there is none.**
  1. Transit-oriented development stops and zones under Section 65912.156.
  2. Very low vehicle travel areas, with both the regional and city comparisons.

(c) **Caltrans.** Major transit stops under Section 21064.3 of the Public Resources Code, and the functional classification and access control of state highways.

(d) **The California Tax Credit Allocation Committee.** The opportunity map, as a map with census tract and block group identifiers.

(e) **The Office of the State Fire Marshal.** Fire hazard severity zones and the state responsibility area.

(f) **The California Coastal Commission.**
  1. The coastal zone boundary.
  2. The certification status of each local coastal program segment.
  3. The sea level rise projections used under Section 65913.4(a)(6)(A)(iii).

(g) **The State Water Resources Control Board and the Department of Toxic Substances Control.** Every site on the list compiled under Section 65962.5, as a map.

(h) **The Department of Conservation and the California Geological Survey.** Important farmland, agricultural conservation easements, and earthquake fault and seismic hazard zones.

(i) **The Department of Fish and Wildlife.** The reserve and conservation lands of each natural community conservation plan and habitat conservation plan.

(j) **Every other state or regional agency.** Any other map or finding on which the application of a state housing law to a site depends.

**[65999.51]. The statutes.** The Legislative Counsel shall make the current and historical text of every California code section available through a free, documented interface that meets the requirements of Section [65999.21]\(a) and (b).

**[65999.52]. No closed formats.** On and after the compliance date, no state agency shall publish data that determines the application of a land-use or housing law only as an interactive dashboard, a PDF, an image, a workbook, or behind a login, a CAPTCHA, or a license restricting use.

---

### Article 6. Simple Zoning

> *Drafter's note: Article 6 is Part 2. It can be passed with Part 1 or later, and it relies on Part 1's Registry. The Japanese system sets thirteen use districts nationally (Building Standards Act, Art. 48 and Table 2; City Planning Act, Art. 8). Uses accumulate from the most restrictive district to the least, and municipalities choose floor-area and coverage limits from national menus (Building Standards Act, Arts. 52–53). This article follows that model with seven districts. It is stricter than Japan in one respect: Japan still allows some overlays, such as special-use districts, height-control districts, and district plans. This article does not.*

**[65999.60]. Seven districts.**

(a) On and after *[January 1, 2032]*, a local agency shall not establish, map, or enforce any zoning district other than the following, as defined in Schedules B and C:

| Code | District |
|---|---|
| **OS** | Open Space |
| **RU** | Rural |
| **LR** | Low-Rise Residential |
| **MR** | Mid-Rise Residential |
| **C** | Commercial |
| **I** | Industrial |
| **XI** | Exclusive Industrial |

(b) Two districts have limits on where they may be mapped:
  1. **OS** may be mapped only on land owned by a public agency, or subject to a recorded conservation or open-space easement.
  2. **RU** may be mapped only on land outside an urban area as most recently defined by the United States Census Bureau.

(c) The district definitions in Schedules B and C are uniform throughout the state. A local agency may not add to, subtract from, or vary them, except by choosing parameters under Section [65999.62].

**[65999.61]. Uses.**

(a) The uses permitted in each district are those in Schedule B. Uses are cumulative: each district permits the uses of the districts above it in Schedule B, except as Schedule B states.

(b) Every use that Schedule B lists as permitted in a district is permitted by right. It is subject only to the objective standards of this article and to state and federal law. A local agency shall not require a conditional use permit, variance, or other discretionary approval for it.

**[65999.62]. Development standards.**

(a) In each district, development is limited only by the following:
  1. **Maximum height**, chosen by the local agency from the menu in Schedule C.
  2. **Maximum floor area ratio**, chosen by the local agency from the menu in Schedule C.
  3. **Maximum lot coverage**, chosen by the local agency from the menu in Schedule C.
  4. **Setbacks**, as fixed in Schedule C.
  5. **Minimum lot size for a subdivision**, which shall not exceed *[1,200]* square feet in LR, MR, C, and I.

(b) A chosen parameter shall apply uniformly to every parcel in the same district on the same block. A "block" means the area bounded by public streets, rights-of-way, or the jurisdiction's boundary.

(c) No local agency may choose a parameter that is lower than any minimum required by another state law. Examples are Sections 65852.21, 65912.157, and 66499.41.

**[65999.63]. Prohibited regulations.** On and after *[January 1, 2032]*, a local agency shall not adopt or enforce any of the following:

(a) Overlay districts: any overlay, combining, supplemental, floating, or special district, or any other district that modifies the regulations of an underlying district. This includes height districts, design overlays, specific-plan zones, community standards districts, and historic districts, except as permitted by Section [65999.64].

(b) Planned development: any planned development, planned unit development, or similar zone, or any zone whose standards are set by an individual ordinance, plan, or permit.

(c) Parcel conditions: any condition, limitation, or qualification on the zoning of one or more parcels, such as a "Q," "T," or "D" condition. This does not apply to a recorded development agreement under Article 2.5 (commencing with Section 65864), which binds only the owner who signs it.

(d) Density and unit limits: any maximum density, maximum number of dwelling units, minimum lot area per unit, minimum unit size, or bedroom-mix requirement.

(e) Parking: any minimum number of off-street parking spaces.

(f) Open space: any required private or common open space per unit.

(g) Design review: any design standard that is not objective, and any discretionary design review. A local agency may adopt objective design standards only from a menu the department adopts.

(h) Unlisted standards: any standard of a kind not listed in Section [65999.62].

**[65999.64]. Rules that remain, applied by reference.**

(a) The following continue to apply. Each applies only as mapped in the Registry by the agency responsible for it, and not as a local district:
  1. regulations required by state or federal law for mapped hazards, applied by reference to the state or federal map: fire hazard severity zones, earthquake fault and seismic hazard zones, and special flood hazard areas, including floodplain regulations required for participation in the National Flood Insurance Program;
  2. airport land use compatibility plans under Article 3.5 (commencing with Section 21670) of Chapter 4 of Part 1 of Division 9 of the Public Utilities Code;
  3. the Coastal Act, through a local coastal program that uses the districts of this article;
  4. timberland production zones under Chapter 6.7 (commencing with Section 51100) of Part 1 of Division 1 of Title 5;
  5. agricultural preserves and contracts under the Williamson Act;
  6. TOD zones and other areas defined by state housing law.

(b) A local agency may designate an individual building, structure, or site as a historic landmark. A designation may regulate only the demolition or alteration of that resource. It may not regulate use, density, height, or floor area on that parcel or any other.

(c) Each designation under subdivision (b) shall be published in the Registry.

> *Drafter's note: [65999.64]\(b) abolishes historic districts as zoning overlays. Individual landmarks remain. This is a significant policy choice. A softer version would allow existing historic districts to remain, but forbid new ones and forbid any district rule on use, density, height, or floor area.*

**[65999.65]. Boundaries.**

(a) District and parameter boundaries shall follow parcel lines or the centerlines of streets, rights-of-way, or waterways.

(b) No parcel smaller than *[2]* acres may be placed in more than one district.

**[65999.66]. Conversion.**

(a) No later than *[January 1, 2032]*, each local agency shall adopt and publish to the Registry a zoning map that uses only the districts and parameters of this article.

(b) The conversion shall not reduce, for any parcel, any of the following below what the agency's regulations permitted on *[January 1, 2028]*:
  1. the uses permitted by right;
  2. the maximum height;
  3. the maximum floor area;
  4. the maximum lot coverage;
  5. the residential capacity.

Section 66300 applies to the conversion.

(c) Where the prior regulations set no floor area ratio, the agency shall choose a ratio at least sufficient to allow the prior maximum density at an average unit size of *[1,000]* square feet.

(d) If a local agency does not complete the conversion on time, the department shall convert its zoning by *[July 1, 2032]*. For each parcel, the department shall assign the district and the parameters from Schedule C that are at least as permissive on every measure as the parcel's Parcel Standards Record. Where Schedule C has no value that permissive, it shall assign the highest value Schedule C allows. The department's conversion shall have the force of a local ordinance until the agency adopts its own conforming conversion.

**[65999.67]. Plans conform.**

(a) Not later than *[January 1, 2033]*, each local agency shall amend its general plan to use the districts of this article as its land use designations, or to adopt a published crosswalk to them.

(b) A specific plan, community plan, or other area plan may address public facilities, infrastructure, and financing. It shall not establish a zoning district or a development standard, notwithstanding Sections 65450 to 65457.

(c) A local ordinance or plan adopted under Section 65912.160 or 65912.161, or under any other state housing law, shall be expressed through the parameters of this article and the Parcel Standards Record. It shall not be expressed as a separate district.

**[65999.68]. Apartment bans.**

(a) A zoning regulation that permits a single-unit dwelling on a parcel but prohibits a multifamily building of the same size on that parcel is an action materially inconsistent with the obligation to affirmatively further fair housing under paragraph (1) of subdivision (b) of Section 8899.50.

(b) On and after *[January 1, 2029]*, notwithstanding any other law, the following applies on every parcel where a local agency permits a single-unit dwelling, other than an accessory dwelling unit:
  1. The local agency shall permit, by right, a residential building containing any number of dwelling units.
  2. The building is subject only to the objective height, floor area, lot coverage, and setback standards that would apply to a single-unit dwelling on the same parcel.
  3. No maximum density, maximum number of units, minimum lot area per unit, minimum unit size, or parking requirement shall apply to the building, beyond any that would apply to a single-unit dwelling on the parcel.
  4. The local agency shall approve the building ministerially, without a discretionary permit or hearing.

(c) Subdivision (b) does not apply to a parcel located within a very high fire hazard severity zone, as determined under Section 51178, unless the building meets the fire hazard mitigation standards applicable to the development.

(d) A violation of this section is a violation of Section 8899.50 for purposes of subdivision (j) of Section 65585.

(e) This section applies independently of the rest of this article. When a local agency's conversion under Section [65999.66] takes effect, the districts of this article satisfy this section.

> *Drafter's note: [65999.68] is the "same envelope" rule: wherever a house is allowed, an apartment building of the same size is allowed too. It adds homes without adding bulk, which removes the usual objection about building size. Section 8899.50(d) says that section, alone, requires no particular action, so a court would not read it to outlaw apartment bans. This section supplies what (d) leaves out, and borrows § 8899.50's mandatory duty and HCD's existing power to refer violations of it to the Attorney General.*

---

### Article 7. Enforcement

**[65999.70]. Department review.**

(a) The department shall review each local agency's Registry submissions.

(b) If it finds that an agency has not complied with this chapter, it shall notify the agency in writing. The agency has *[60]* days to cure.

(c) If the agency does not cure, the department shall publish its finding in the Registry. It may refer the matter to the Attorney General, and Section 65585(j) to (l) applies as if the agency had violated a law listed in Section 65585(j).

**[65999.71]. Consequences.** While a finding of noncompliance under Section [65999.70] remains uncured, all of the following apply:

(a) The local agency's housing element is deemed not in substantial compliance with Article 10.6 (commencing with Section 65580), for purposes of Section 65589.5(d)(5) and (h)(11).

(b) The agency is ineligible for any grant or loan of state funds administered by the department, the Strategic Growth Council, or the California Transportation Commission that is awarded on a competitive basis.

(c) Section [65999.40] applies to every regulation not in conforming form.

**[65999.72]. Private enforcement.**

(a) Any person may bring an action under Section 1085 of the Code of Civil Procedure to enforce this chapter.

(b) A court that finds a violation shall order compliance within *[60]* days. It shall award reasonable attorney's fees and costs to the plaintiff.

(c) A local agency may not recover fees or costs from a plaintiff in an action under this section, unless the court finds the action was frivolous.

**[65999.73]. No charge for access.** No public agency shall charge for access to the Registry, a Parcel Standards Record, a certified snapshot, or any land-use regulation published under this chapter.

---

### Article 8. Assistance and Costs

**[65999.80]. Tools and assistance.** The department shall provide, without charge:
  1. software to prepare, validate, and publish Registry submissions;
  2. hosting of all local data, so that no local agency needs its own map server;
  3. technical assistance to any local agency that asks for it;
  4. *(Part 2)* a draft conversion of each agency's map under Section [65999.66], prepared from its Parcel Standards Records.

**[65999.81]. Grants.** Subject to appropriation, the department shall make grants to local agencies of under *[50,000]* population to comply with this chapter.

**[65999.82]. Fees.** A local agency may recover the reasonable costs of complying with this chapter through planning and permit fees. It may not recover them through fees for access to any information this chapter requires it to publish.

---

### SECTION 3. Severability

The provisions of this act are severable. If any provision or its application is held invalid, that invalidity shall not affect other provisions or applications that can be given effect without the invalid provision or application. In particular, Article 6 of Chapter [4.4] is severable from the remainder of the chapter, and Section [65999.68] is severable from the remainder of Article 6.

### SECTION 4. Charter cities

The Legislature finds and declares that public access to land-use regulations, and the simplicity and uniformity of those regulations, are matters of statewide concern and not municipal affairs, as that term is used in Section 5 of Article XI of the California Constitution. Therefore, this act applies to all cities, including charter cities.

### SECTION 5. Reimbursement

No reimbursement is required by this act under Section 6 of Article XIII B of the California Constitution, because a local agency or school district has the authority to levy service charges, fees, or assessments sufficient to pay for the program or level of service mandated by this act, within the meaning of Section 17556 of the Government Code.

---

## Schedule A. Minimum contents of the Registry schema

| Element | Contents |
|---|---|
| **Jurisdiction** | Census geographic identifier; name; county; charter or general law; contact; date of last certification |
| **Instrument** | Type (zoning ordinance, overlay, specific plan, condition, inclusionary, historic, state-law instrument, and so on); number; title; date adopted; date effective; status; complete signed text; map of the area to which it applies |
| **District** | Code; name; statewide category (Part 2: one of the seven); defining instrument; uses by statewide use vocabulary; standards |
| **Standard** | Measure (from the controlled list: height, stories, FAR, coverage, density, setbacks by side, lot size and dimensions, parking, open space, unit size, and so on); value with unit, "no limit", or formula; rounding rule; conditions for any alternative set; citation to the instrument and section |
| **Parcel Standards Record** | County and APN; local agency; base district; every instrument applying; resolved uses; resolved standards, with the citation for each; portions, if split; inclusionary requirements; certification; dates published and in effect |
| **Inclusionary** | Tenure; project size at which it begins; each option to comply, as percentages by income level (extremely low, very low, lower, moderate); in-lieu alternatives; parcels covered |
| **Parcel base** | County; APN; geometry; situs address; area; statewide existing-use code; dwelling units; date changed |
| **Mapped areas (state)** | Agency; dataset; geometry; attributes on which state law depends; date effective; share of each parcel within it |
| **Version** | Permanent identifier; version number; published date; superseded date; change summary |

## Schedule B. Districts and uses (Part 2)

Use classes:

- **Residential (R):** dwellings of every type and number, including supportive and transitional housing, residential care, and family child care, and home occupations.
- **Neighborhood (N):** retail, food and drink, personal services, offices, clinics, child care, and places of assembly, each establishment no larger than *[2,500]* square feet unless noted.
- **General (G):** all other commercial, office, lodging, entertainment, institutional, and assembly uses.
- **Light industrial (L):** manufacturing, warehousing, distribution, repair, and laboratories that meet objective statewide performance standards for noise, vibration, odor, and emissions at the lot line.
- **Heavy industrial (H):** all other industrial uses, including uses requiring hazardous materials permits above statewide thresholds.
- **Agriculture (A):** farming, keeping of animals, and agricultural processing.

| District | R | N | G | L | H | A |
|---|---|---|---|---|---|---|
| **OS** Open Space | – | park concessions | – | – | – | – |
| **RU** Rural | ✓ up to *[4]* dwellings per parcel, plus accessory dwelling units | ✓ | – | ✓ agricultural processing only | – | ✓ |
| **LR** Low-Rise Residential | ✓ | ✓ up to *[1,000]* sq ft per establishment | – | – | – | gardens and small animals |
| **MR** Mid-Rise Residential | ✓ | ✓ | ✓ up to *[10,000]* sq ft per establishment | – | – | gardens |
| **C** Commercial | ✓ | ✓ | ✓ | ✓ up to *[10,000]* sq ft per establishment | – | gardens |
| **I** Industrial | ✓ | ✓ | ✓ | ✓ | – | ✓ |
| **XI** Exclusive Industrial | – | ✓ | ✓ | ✓ | ✓ | ✓ |

✓ = permitted by right. – = not permitted. Housing is permitted in every district except OS and XI. As in Japan, XI is the only district that excludes homes. It is also the only district that permits heavy industry.

## Schedule C. Standards menus (Part 2)

Each local agency chooses height, floor area ratio, and coverage for each block from these menus. It may not choose any other value. Setbacks are fixed.

| District | Height (ft) | FAR | Lot coverage | Front / side / rear setback (ft) |
|---|---|---|---|---|
| **RU** | *[35]* | *[0.5]* | *[10, 25]* % | *[20 / 10 / 10]* |
| **LR** | *[35, 45]* | *[1.0, 1.5, 2.0]* | *[50, 60, 70]* % | *[10 / 4 / 4]*; side *[0]* for attached buildings |
| **MR** | *[45, 55, 65, 85]* | *[2.0, 3.0, 4.0, 5.0]* | *[70, 80]* % | *[5 / 0 / 5]*; side *[4]* abutting LR |
| **C** | *[65, 85, 120, 160, no limit]* | *[3.0, 4.0, 6.0, 8.0, 10.0]* | *[80, 100]* % | *[0 / 0 / 0]*; rear *[10]* abutting LR |
| **I** | *[45, 65, 85]* | *[2.0, 3.0, 4.0]* | *[80, 100]* % | *[0 / 0 / 0]*; *[10]* abutting LR |
| **XI** | *[65, no limit]* | *[2.0, 4.0]* | *[80, 100]* % | *[0 / 0 / 0]*; *[20]* abutting any district that permits homes |
| **OS** | *[35]* | *[0.1]* | *[10]* % | *[20 / 20 / 20]* |

In RU, the minimum lot size for a subdivision may be chosen from *[5, 20, 40, 160]* acres.

## Schedule D. Timeline

| Date | Event |
|---|---|
| *[Jan. 1, 2028]* | Act takes effect. Baseline date for Part 2's no-reduction rule. |
| *[July 1, 2028]* | HCD adopts the Registry schema. |
| *[Jan. 1, 2029]* | Registry opens. Apartment bans end: an apartment building of the same size is allowed wherever a house is (§ [65999.68]). |
| *[July 1, 2029]* | County assessors publish the parcel base. |
| *[Jan. 1, 2030]* | **Compliance date.** Local agencies and state agencies have published everything. Unpublished regulations become unenforceable. |
| *[Jan. 1, 2032]* | Part 2: local conversion to the seven districts. Overlays and other prohibited regulations end. |
| *[July 1, 2032]* | Part 2: HCD converts any jurisdiction that has not converted. |
| *[Jan. 1, 2033]* | Part 2: general plans conform. |

---

## Appendix (not part of the bill)

### A. Every problem found so far, and the section that answers it

Each problem below was met while building this site. Sources: `docs/HANDOFF.md`, `docs/ZONING-COVERAGE.md`, `docs/ZONE-STANDARDS.md`, and the `notes` and `blocked` fields in `data/zone-standards/` and the caveats in `data/zoning/`.

| # | Problem | Examples | Answered by |
|---|---|---|---|
| 1 | Code publishers answer automated reading with bot challenges | Municode, eCode360, American Legal, Code Publishing (Bellflower, Gardena, Inglewood, Lakewood, Lynwood, Palmdale, Redondo Beach, Torrance, Pasadena) | §§ [65999.21]\(b), [65999.34]\(a)–(b) |
| 2 | City websites refuse automated requests | Downey, Pomona, Whittier (Akamai), Burbank (Cloudflare), Glendale, Lancaster, West Hollywood, Inglewood; LA County planning (Incapsula) | §§ [65999.34]\(c), [65999.35] |
| 3 | Adopted ordinance not served to software | Los Angeles City Clerk, Ord. 188968 | §§ [65999.24]\(d), [65999.34]\(c) |
| 4 | State statute website blocks scripts | leginfo.legislature.ca.gov | § [65999.51] |
| 5 | State findings only in a dashboard | HCD enforcement letters in Power BI | §§ [65999.50]\(a), [65999.52] |
| 6 | State data only as PDF or workbook | HCD default density memo; CTCAC opportunity map summary workbook | §§ [65999.21]\(f), [65999.52] |
| 7 | State-relied data behind a login, CAPTCHA, or noncommercial license | Statewide VMT compilation (Data Basin login; LCI Site Check reCAPTCHA; CC BY-NC) | §§ [65999.21]\(a)–(b), [65999.50]\(b), [65999.52] |
| 8 | Data the law relies on has no public map | Water Board GeoTracker (Cortese list); sea-level rise for § 65913.4(a)(6)(A)(iii); Caltrans highway access control | §§ [65999.45], [65999.50]\(c), (f), (g) |
| 9 | Regional models missing or inconsistent | VMT in Kern, Tulare, Stanislaus, San Joaquin and other regions, where only the Caltrans model exists and runs 2–3× low | §§ [65999.45], [65999.50]\(b) |
| 10 | Zoning servers refuse other websites (no CORS) | West Sacramento, Santa Clarita | § [65999.21]\(b)(4); § [65999.80] (state hosting) |
| 11 | Zoning layers behind a login | Stanton, Redwood City | § [65999.21]\(a) |
| 12 | Expired certificates; servers not answering | Placer County; Nevada and Inyo counties | § [65999.21]\(b)(5), (d); § [65999.80] |
| 13 | Rate limiting with bot challenges | LA County GIS (Incapsula) | § [65999.21]\(b)(2)–(3) |
| 14 | Regional server outages | SCAG's SB 79 server down, Dec. 1, 2026 | § [65999.21]\(d); § [65999.50]\(b) |
| 15 | Revised zoning published as a new layer, so the old one silently goes stale | Oakland (per ordinance), Pomona and Whittier (by year), Kern assessor (by year), Colma, Norwalk | § [65999.21]\(c) |
| 16 | No update date on a layer | Vista, Dublin, Belmont, Los Altos, Newport Beach, Carlsbad, Foster City, Lancaster, unincorporated Orange County | § [65999.24]\(d); Schedule A (Version) |
| 17 | Layers years out of date | Arcadia (2013), Fullerton (2017), Menlo Park and Monrovia (2018), Laguna Beach and Irwindale (2019), San Fernando ("2013"); San Mateo County parcels (2022) | §§ [65999.23]\(a), [65999.33] |
| 18 | No zoning layer at all | About 60 cities in SB 79 counties and many more elsewhere (Mission Viejo, Compton, South Gate, Hawthorne, Santa Rosa, Moreno Valley, Salinas …) | § [65999.30]; § [65999.80] |
| 19 | Only third-party copies exist | Santa Ana (consultant), Gilroy and San Fernando (students), Berkeley (corridor study copy), Half Moon Bay, Laguna Niguel, Norwalk, Delano, Hillsborough | §§ [65999.30], [65999.36] |
| 20 | Layer covers only part of the city | Berkeley (study corridors), El Monte (downtown) | § [65999.24]\(a) |
| 21 | Layer shows proposed, draft, or working zoning | Lomita (proposed only), Vallejo ("Zoning_Draft" with review notes) | § [65999.24]\(e) |
| 22 | Map and code use different zone names | Palmdale (map has old names, code has new) | § [65999.24]\(b) |
| 23 | Map shows both old and new districts | Carson | § [65999.24]\(e) |
| 24 | Map shows general plan designation or zone category, not the zone | Lynwood, Downey, South Pasadena (old code next to 2023 GP designation) | §§ [65999.30]\(a), (c), [65999.41]\(b) |
| 25 | Map wrong on a landmark | Torrance (Del Amo Fashion Center as R3) | §§ [65999.24], [65999.33]\(e), [65999.41] |
| 26 | Parcels with no zone | West Covina (~1% of parcels) | § [65999.24]\(a) |
| 27 | Layer has no zone field, or several zones packed in one field | Ojai, Yuba City; "C-1; PR" | §§ [65999.22], [65999.31] |
| 28 | Zoning split across layers | Del Norte County (coastal and non-coastal) | § [65999.24]\(a) |
| 29 | Same-named places in other states returned by search | Ripon WI, Auburn AL, Sanger TX, Lodi WI, Ephraim UT, Arlington TX | § [65999.22]\(b) |
| 30 | Ordinance adopted, map not yet updated | Pasadena North Lake (Ord. 7477); Inglewood; Carson | § [65999.33]\(a)–(c) |
| 31 | Plan approved, ordinance pending | Pasadena Fair Oaks Orange Grove | § [65999.24]\(e) |
| 32 | Only draft versions of adopted plans available | Inglewood Westchester/Veterans and Crenshaw/Imperial TOD plans | § [65999.24]\(d) |
| 33 | Adopted ordinance posted without its first and signature pages | Pico Rivera Ord. 1201 | § [65999.24]\(d) |
| 34 | Standards not published as data anywhere | Nearly every city; standards read from housing elements several years old | §§ [65999.30], [65999.31] |
| 35 | Summary charts disclaim being the law | Los Angeles (CP-7150), West Covina | §§ [65999.31]\(e), [65999.41] |
| 36 | Standards with no single figure | "20% of lot depth, 25 ft max"; LA RFAR in subsection C.5 | § [65999.22]\(c); § [65999.32]\(a) |
| 37 | Standards set by maps that are never published | Pasadena specific plans; Alhambra RH by area; Inglewood MU-1 subdistricts | § [65999.32]\(b) |
| 38 | "Prevailing" or compatibility-based standards | Inglewood TOD "prevailing" street setback | § [65999.32]\(e) |
| 39 | Silence read as "no maximum" | Commercial and mixed-use zones | § [65999.32]\(c) |
| 40 | Rounding rules and units-by-lot tables | Pasadena RM; Alhambra | § [65999.32]\(d); § [65999.22]\(c)(3) |
| 41 | Alternative "flexible" standards | Alhambra § 23.12.060 | § [65999.31]\(c) |
| 42 | Overlays not mapped, or mapped in a separate field | Bellflower, Pico Rivera, Gardena MUO, West Hollywood incentive overlay | §§ [65999.30]\(b), [65999.31]; Part 2 § [65999.63]\(a) |
| 43 | Parcel-specific conditions and limitations | Los Angeles Q, T, D; CPIO, CDO, RIO, HPOZ | §§ [65999.30]\(b), [65999.31]; Part 2 § [65999.63]\(c) |
| 44 | Density set by GP designation and suffix, not zone | Unincorporated LA County (H9, H18, H30 …) | § [65999.31]; Part 2 § [65999.67]\(a) |
| 45 | Specific plans, PD zones, community standards districts | Nearly every city; LA County CSDs | §§ [65999.30]\(b), [65999.31]; Part 2 §§ [65999.63]\(a)–(b), [65999.67]\(b) |
| 46 | Use tables ambiguous or contradictory on apartments | Monterey Park (element says mixed use allowed; table says not permitted); Pasadena RS | § [65999.30]\(d); Part 2 § [65999.61] |
| 47 | Inclusionary requirements varying by unmapped area | LA County submarkets; Long Beach | §§ [65999.30]\(e), [65999.31]\(a)(12) |
| 48 | Inclusionary program not findable | Most of the cities in `data/zone-standards/` | § [65999.30]\(e) |
| 49 | Local density bonus provisions superseded but still on the books | Pasadena PMC ch. 17.43 (35% table; Central District subdistricts that no longer exist) | § [65999.33]\(d) |
| 50 | Local SB 79 ordinances with no published parcel coverage | Cities with ordinances in force but no parcel list | §§ [65999.30]\(g), [65999.44] |
| 51 | Historic registers and plan boundaries spotty | Published by a few dozen cities only | § [65999.30]\(b), (h) |
| 52 | Statute silent on sites partly in a mapped area | Fire zones (§ 65912.161; § 65913.4(a)(6)(D)) | § [65999.43] |
| 53 | Counties with no current parcel layer of their own | Kings, Butte, Glenn, Plumas, Modoc, Sierra, Trinity, Tehama, Amador | § [65999.23] |
| 54 | Assessor land-use codes incompatible, or missing | Each county has its own; many publish none | § [65999.23]\(b) |
| 55 | Hundreds of distinct local zone types | 143+ jurisdictions mapped, each with its own codes | Part 2 §§ [65999.60]–[65999.62] |

Two problems are outside the state's reach and are not addressed. The USFWS wetlands server blocks headless browsers, and FEMA's National Flood Hazard Layer is federal. Section [65999.50]\(j) could be read to require the state to mirror such federal layers in the Registry. A future draft could say so expressly.

### B. What one Parcel Standards Record might look like (illustrative)

```json
{
  "schema": "ca-zoning-registry/1.0",
  "parcel": { "county": "06037", "apn": "5555-012-034" },
  "jurisdiction": { "geoid": "0644000", "name": "Los Angeles" },
  "status": "in-effect",
  "effective": "2030-01-01",
  "published": "2029-12-18",
  "certifiedBy": "Director of Planning",
  "district": "C2-1",
  "instruments": [
    { "type": "zoning-district", "id": "LAMC-12.14", "adopted": "1946-06-01" },
    { "type": "height-district", "id": "HD-1" },
    { "type": "parcel-condition", "id": "Ord-180000-Q", "adopted": "2008-05-14" }
  ],
  "uses": {
    "residential-5plus": "by-right",
    "residential-sole-use": "by-right",
    "retail": "by-right"
  },
  "standards": {
    "heightFt": { "value": 45, "cite": "Ord. 180000 Q-condition 2" },
    "far": { "value": 1.5, "cite": "LAMC § 12.21.1 A.1" },
    "lotAreaPerUnitSqFt": { "value": 400, "cite": "LAMC § 12.22 A.18" },
    "frontSetbackFt": { "value": 0, "cite": "LAMC § 12.14 C" },
    "sideSetbackFt": {
      "formula": "min(16, 5 + max(0, stories - 2))",
      "cite": "LAMC § 12.11 C.2"
    },
    "minParkingPerUnit": { "value": 0, "cite": "Gov. Code § 65863.2 (within ½ mile of a major transit stop)" }
  },
  "inclusionary": null,
  "version": { "id": "rec-7f3e…", "supersedes": "rec-19ac…" }
}
```

*(The figures are invented to show the format, not to describe a real parcel.)*

Under Part 2 the same parcel would need only this:

```json
{ "district": "C", "heightFt": 65, "far": 3.0, "coveragePct": 100 }
```

### C. Policy choices left to the author

1. **Part 2's number of districts.** Seven, against Japan's thirteen. Merging RU into OS, or MR into C, would leave five.
2. **Historic districts.** Section [65999.64]\(b) keeps individual landmarks and ends historic districts. A softer version would grandfather existing districts.
3. **No test without a map.** Section [65999.45] determines unmapped conditions in the project's favor. A softer version would require only that the agency publish within a year.
4. **The housing element penalty.** Section [65999.71]\(a) makes noncompliance with this act open the builder's remedy. That is the act's strongest lever. Without it, enforcement rests on unenforceability and lawsuits.
5. **The numbers in Schedules B and C.** Every bracketed figure is a placeholder chosen to be at least as permissive as current state law (SB 79, SB 9, the SHRA). The author should set them.
6. **Who runs the Registry.** HCD is chosen because it already enforces housing law and publishes the data this site uses best (the housing element compliance report and annual progress reports on data.ca.gov). The Governor's Office of Land Use and Climate Innovation is the alternative.
7. **The reach of the apartment-ban section.** Section [65999.68] applies statewide. Its fair housing basis is strongest in high-resource tracts on the CTCAC/HCD Opportunity Map, which the Registry already carries under § [65999.50]\(d). If the statewide version cannot pass, limiting it to those tracts would be a fallback. It also takes effect only on the stated date. A more aggressive version would declare that subdivision (a) is declaratory of existing law, so existing apartment bans are already violations. That risks a court disagreeing, given § 8899.50(d).
8. **The Coastal Act.** Section [65999.12]\(b) speeds the Coastal Commission's review but leaves its authority intact. A local coastal program must still be amended to use Part 2's districts.
