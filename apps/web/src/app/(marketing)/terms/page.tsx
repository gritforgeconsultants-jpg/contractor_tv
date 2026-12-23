import { Legal } from "@/features/marketing/legal";
export const metadata = { title: "Terms of service", robots: { index: false } };
export default function Page() {
  return (
    <Legal
      title="Terms of service"
      topics={[
        ["Accounts", "Who may open one and who is responsible for it."],
        [
          "Advertising budget and fees",
          "When budgets are charged, refunds for under-delivery and cancellation.",
        ],
        ["Creative rights", "Your confirmation that you own or may use photos, music, voices and claims."],
        ["Contractor licensing", "Your responsibility to hold and display required licenses."],
        ["Storm advertising", "Rules on contractor solicitation after disasters, which differ by state."],
        ["No guarantee of results", "Forecasts are estimates and leads are not promised."],
      ]}
    />
  );
}
