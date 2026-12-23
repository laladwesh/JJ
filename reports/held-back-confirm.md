# Held-back files: your decision needed

Rule applied: nothing is published unless it is clearly public-facing. Brochures, programmes, schedules, CFP flyers and lecture slides
were already `PUBLIC` (199 files). The 35 files below were re-read for this review. **None qualifies for automatic release**, so all 35 stay hidden.

I opened the six files named "certificate"; every one is a named attendee list ("List of Candidates Who Attended … and E-Certificates Issued"),
with names, registration IDs and affiliations (SPARC5 also lists email addresses). There is no name-free certificate in the set.

## A. Names or personal data — keep private (confirm)
| File | What it is |
|---|---|
| `GIAN/GIAN_DD_Details.pdf` | demand-draft (payment) details |
| `GIAN/GIAN_marklist.pdf` | participant marks |
| `INAE1/Final_List.pdf`, `INAE2/List_Final.pdf` | candidate lists |
| `ISEA_AHS/Documents/ISEA_List_External.pdf`, `ISEA_List_Internal.pdf` | participant lists |
| `SPARC1/Final_List.pdf`, `SPARC2/Final_Confirmed_List.pdf`, `SPARC3/SPARC3_Confirmation_List.pdf`, `SPARC4/SPARC4_ConfirmationList.pdf`, `SPARC5/SPARC5_Confirmed_List1.pdf` | confirmed-candidate lists |
| `SPARC1/Certificate_Delivered_23June.pdf`, `SPARC2/Certificate_Delivered_19July.pdf`, `SPARC3/SPARC3_Certificate_List.pdf`, `SPARC4/SPARC4_Certificate_List.pdf`, `SPARC5/SPARC5_ Certificate_List.pdf` | attendee / e-certificate lists (named) |
| `TEQIP/final_teqip_display.pdf`, `TEQIP/final_non-teqip_display.pdf` | shortlists |
| `TEQIP-3/Application_Final.pdf`, `TEQIP-3/PWET2019/List_R4_30May.pdf` | lists (file not downloaded) |

## B. Application / NOC / endorsement forms — keep private (confirm)
`INAE1/Endorsement_Form.pdf` (blank NOC template, no personal data) and `.docx` (not downloaded);
`ISEA_AHS/Documents/ISEA-Workshop-IITG-2019-Form.pdf` / `.docx`;
`TEQIP-3/TEQIP3_ACA_AF|EF.pdf|.doc`, `TEQIP-3/PWET2019/TEQIP3_PWET_AF|EF.pdf|.doc` (none downloaded).

## C. Outdated logistics — keep private (confirm)
`GIAN/bus-timings-2010.pdf`.

## D. Identity problem
`Images/Amit.jpg`, `SPARC3/Amit.jpg` — two different source files share the name; only one is on disk. Hidden until the correct file is present.

## To publish any of these
Tell me which, or: in `/admin` (OWNER) set the Asset's visibility to `PUBLIC`, then `npm run assets:sync && npm run build` and re-upload `out/`.
Event pages that mention a file only link to it once it is public.
