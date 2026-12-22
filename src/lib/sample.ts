import type { Policy, Question } from "./types";

// Fictional company. Any resemblance to a real one is accidental.
export const SAMPLE_COMPANY = "Larkspur Analytics";

export const SAMPLE_POLICIES: Policy[] = [
  {
    name: "Access Control Policy",
    text: `# Larkspur Analytics - Access Control Policy

All employees and contractors must use multi-factor authentication (MFA) to access production systems, email, and the source code repository.

Access is granted on a least-privilege basis and must be approved by the employee's manager and the system owner.

Access rights to production systems are reviewed quarterly by the Security team.

When an employee or contractor leaves the company, all of their access is revoked within 24 hours of their last working day.

Passwords must be at least 12 characters long. Shared accounts are not permitted.`,
  },
  {
    name: "Encryption Policy",
    text: `# Larkspur Analytics - Encryption Policy

Customer data stored in our production databases is encrypted at rest using AES-256.

Data in transit over public networks is encrypted using TLS 1.2 or higher.

Encryption keys are managed in our cloud provider's key management service and are rotated annually.

Database backups are encrypted at rest using the same standard as production data.

All company laptops must have full-disk encryption enabled.`,
  },
  {
    name: "Incident Response Policy",
    text: `# Larkspur Analytics - Incident Response Policy

The Head of Security leads the incident response team and is responsible for coordinating the response to security incidents.

Incidents are classified into three severity levels: low, medium, and high.

If a confirmed security breach affects customer data, Larkspur Analytics will notify affected customers within 72 hours of confirming the breach.

A post-incident review is completed within 10 business days of closing a high-severity incident.

The incident response plan is tested at least once a year through a tabletop exercise.`,
  },
  {
    name: "Privacy Policy",
    text: `# Larkspur Analytics - Privacy Policy

We collect only the personal data needed to provide our service.

Larkspur Analytics does not sell personal data to third parties.

Customer data is stored in data centers located in the United States.

Customer data is deleted within 30 days after the customer's contract ends.

We respond to data subject requests (access, correction, deletion) within 30 days.

A list of our subprocessors is published on our website and updated when it changes.`,
  },
];

// Q11-12 are partly answered; Q2, Q4 and Q5 are partial too, because the evidence is narrower
// than the question (production systems only, production databases only, public networks only).
// Q13-15 are not answered at all.
export const SAMPLE_QUESTIONS: Question[] = [
  { id: "Q1", text: "Do you require multi-factor authentication for access to production systems?" },
  { id: "Q2", text: "How often are user access rights reviewed?" },
  { id: "Q3", text: "How quickly is access removed when an employee leaves?" },
  { id: "Q4", text: "Is customer data encrypted at rest? If so, with what algorithm?" },
  { id: "Q5", text: "What is the minimum TLS version used for data in transit?" },
  { id: "Q6", text: "How often are encryption keys rotated?" },
  { id: "Q7", text: "Will you notify us of a data breach, and within what timeframe?" },
  { id: "Q8", text: "How often is your incident response plan tested?" },
  { id: "Q9", text: "Do you sell personal data to third parties?" },
  { id: "Q10", text: "What happens to our data when the contract ends?" },
  { id: "Q11", text: "Is all data, including backups and application logs, encrypted at rest?" },
  { id: "Q12", text: "Can customer data be hosted in both the EU and the US?" },
  { id: "Q13", text: "Do you have a current SOC 2 Type II report?" },
  { id: "Q14", text: "Do you perform annual penetration tests by an independent third party?" },
  { id: "Q15", text: "Do you run background checks on new employees?" },
];
