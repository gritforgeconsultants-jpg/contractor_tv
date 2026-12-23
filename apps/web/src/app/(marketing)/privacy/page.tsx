import { Legal } from "@/features/marketing/legal";
export const metadata = { title: "Privacy policy", robots: { index: false } };
export default function Page() {
  return (
    <Legal
      title="Privacy policy"
      topics={[
        [
          "Information collected",
          "Account, business and lead details, call records, uploaded media and usage data.",
        ],
        [
          "Lead information",
          "Who controls homeowner data, how long it is kept, and how someone can ask for deletion.",
        ],
        ["Advertising data", "What is shared with advertising, call tracking and payment providers."],
        ["Call recording", "Consent rules, which differ by state."],
        ["Your rights", "Access, correction, deletion and opt-out under applicable state laws."],
      ]}
    />
  );
}
