# Files NOT published by default: owner review needed

These files look like private or administrative records (participant lists, certificates, marks, forms, outdated logistics),
or have a file-identity problem. The importer marks them `REVIEW`: they are **not** copied to `public/files/`,
no public page links to them, and the old URLs are **not** redirected.
Nothing was deleted: the originals are still in `assets/`.

To publish one, the OWNER sets its visibility to `PUBLIC` in the admin panel (Assets) and runs the asset sync
(`npm run assets:sync`). Editors cannot change visibility.

35 files:

| Legacy path | Group | File downloaded? | Why flagged | Linked from |
|---|---|---|---|---|
| `GIAN/bus-timings-2010.pdf` | LOGISTICS | PRESENT | Outdated (2010) campus bus timetable; administrative record | GIAN/gian2017.html |
| `GIAN/GIAN_DD_Details.pdf` | PARTICIPANT_LIST | PRESENT | Participant list or marks: personal data of named individuals | GIAN/gian2017.html |
| `GIAN/GIAN_marklist.pdf` | PARTICIPANT_LIST | PRESENT | Participant list or marks: personal data of named individuals | GIAN/gian2017.html |
| `Images/Amit.jpg` | PORTRAIT | PRESENT | Two different source files share this name (assets/ keeps only one); may show the wrong person. Re-download from the live site before publishing. | students.html |
| `INAE1/Endorsement_Form.docx` | FORM | MISSING | Administrative form (NOC / application / endorsement) | inae.html |
| `INAE1/Endorsement_Form.pdf` | FORM | PRESENT | Administrative form (NOC / application / endorsement) | inae.html |
| `INAE1/Final_List.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | inae.html |
| `INAE2/List_Final.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | inae2.html |
| `ISEA_AHS/Documents/ISEA_List_External.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | isea_ahs.html |
| `ISEA_AHS/Documents/ISEA_List_Internal.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | isea_ahs.html |
| `ISEA_AHS/Documents/ISEA-Workshop-IITG-2019-Form.docx` | FORM | MISSING | Administrative form (NOC / application / endorsement) | isea_ahs.html |
| `ISEA_AHS/Documents/ISEA-Workshop-IITG-2019-Form.pdf` | FORM | PRESENT | Administrative form (NOC / application / endorsement) | isea_ahs.html |
| `SPARC1/Certificate_Delivered_23June.pdf` | CERTIFICATE | PRESENT | Certificate / attendee list: names of participants | sparc1.html |
| `SPARC1/Final_List.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | sparc1.html |
| `SPARC2/Certificate_Delivered_19July.pdf` | CERTIFICATE | PRESENT | Certificate / attendee list: names of participants | sparc2.html |
| `SPARC2/Final_Confirmed_List.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | sparc2.html |
| `SPARC3/Amit.jpg` | PORTRAIT | PRESENT | Two different source files share this name (assets/ keeps only one); may show the wrong person. Re-download from the live site before publishing. | sparc3.html, sparc5.html |
| `SPARC3/SPARC3_Certificate_List.pdf` | CERTIFICATE | PRESENT | Certificate / attendee list: names of participants | sparc3.html |
| `SPARC3/SPARC3_Confirmation_List.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | sparc3.html |
| `SPARC4/SPARC4_Certificate_List.pdf` | CERTIFICATE | PRESENT | Certificate / attendee list: names of participants | sparc4.html |
| `SPARC4/SPARC4_ConfirmationList.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | sparc4.html |
| `SPARC5/SPARC5_ Certificate_List.pdf` | CERTIFICATE | PRESENT | Certificate / attendee list: names of participants | sparc5.html |
| `SPARC5/SPARC5_Confirmed_List1.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | sparc5.html |
| `TEQIP-3/Application_Final.pdf` | PARTICIPANT_LIST | MISSING | Candidate / participant list: names of private individuals | teqip3.html |
| `TEQIP-3/PWET2019/List_R4_30May.pdf` | PARTICIPANT_LIST | MISSING | Candidate / participant list: names of private individuals | teqip3b.html |
| `TEQIP-3/PWET2019/TEQIP3_PWET_AF.doc` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3b.html |
| `TEQIP-3/PWET2019/TEQIP3_PWET_AF.pdf` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3b.html |
| `TEQIP-3/PWET2019/TEQIP3_PWET_EF.doc` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3b.html |
| `TEQIP-3/PWET2019/TEQIP3_PWET_EF.pdf` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3b.html |
| `TEQIP-3/TEQIP3_ACA_AF.doc` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3.html |
| `TEQIP-3/TEQIP3_ACA_AF.pdf` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3.html |
| `TEQIP-3/TEQIP3_ACA_EF.doc` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3.html |
| `TEQIP-3/TEQIP3_ACA_EF.pdf` | FORM | MISSING | Administrative form (NOC / application / endorsement) | teqip3.html |
| `TEQIP/final_non-teqip_display.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | TEQIP/teqip_raca16.html, TEQIP/updates.html |
| `TEQIP/final_teqip_display.pdf` | PARTICIPANT_LIST | PRESENT | Candidate / participant list: names of private individuals | TEQIP/teqip_raca16.html, TEQIP/updates.html |

Reviewed by opening the first lines of the downloaded PDFs: all participant lists contain names of private individuals
(shortlists, confirmed candidates, attendee/certificate lists, GIAN participant list with application numbers and gender/category).
`Endorsement_Form.pdf` is a blank NOC template with no personal data but is administrative, so it is held for your decision.
