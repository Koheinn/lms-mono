"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-provider";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { getErrorMessage } from "@/lib/api/errors";
import {
  getMyInstructorApplication,
  submitInstructorApplication,
  type InstructorApplication,
} from "@/lib/api/instructor-applications";

const MIN_LEN = 20;

export function InstructorApplyPanel() {
  const { user, refreshUser } = useAuth();
  const [application, setApplication] = useState<InstructorApplication | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [qualifications, setQualifications] = useState("");
  const [experience, setExperience] = useState("");
  const [motivation, setMotivation] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [yearsExperience, setYearsExperience] = useState("0");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [linkedInUrl, setLinkedInUrl] = useState("");
  const [phone, setPhone] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const latest = await getMyInstructorApplication();
      setApplication(latest);
      if (latest?.status === "APPROVED") {
        await refreshUser();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load application status"));
    } finally {
      setLoading(false);
    }
  }, [refreshUser]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const years = Number(yearsExperience);
    if (
      qualifications.trim().length < MIN_LEN ||
      experience.trim().length < MIN_LEN ||
      motivation.trim().length < MIN_LEN
    ) {
      setError(`Qualifications, experience, and motivation must each be at least ${MIN_LEN} characters.`);
      return;
    }
    if (specialty.trim().length < 3) {
      setError("Specialty must be at least 3 characters.");
      return;
    }
    if (!Number.isInteger(years) || years < 0 || years > 50) {
      setError("Years of experience must be a whole number from 0 to 50.");
      return;
    }

    setPending(true);
    try {
      const created = await submitInstructorApplication({
        qualifications: qualifications.trim(),
        experience: experience.trim(),
        motivation: motivation.trim(),
        specialty: specialty.trim(),
        yearsExperience: years,
        ...(portfolioUrl.trim() ? { portfolioUrl: portfolioUrl.trim() } : {}),
        ...(linkedInUrl.trim() ? { linkedInUrl: linkedInUrl.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      setApplication(created);
      setMessage("Application submitted. An administrator will review it.");
      setQualifications("");
      setExperience("");
      setMotivation("");
      setSpecialty("");
      setYearsExperience("0");
      setPortfolioUrl("");
      setLinkedInUrl("");
      setPhone("");
      await refreshUser();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading application status…</p>;
  }

  if (!user) {
    return <AuthMessage>Sign in to apply as an instructor.</AuthMessage>;
  }

  if (user.role === "ADMIN" || user.role === "INSTRUCTOR") {
    return (
      <div className="space-y-3">
        <AuthMessage tone="info">
          {user.role === "INSTRUCTOR"
            ? "You already have instructor access. Applications are only for students."
            : "Administrator accounts do not use the student instructor-application flow."}
        </AuthMessage>
        <Button variant="outline" render={<Link href="/profile" />}>
          Back to profile
        </Button>
      </div>
    );
  }

  const canSubmit =
    !application ||
    application.status === "REJECTED";

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>
          Students can apply to become instructors. An administrator reviews your
          qualifications, experience, and motivation. Approval is the only path to
          the instructor role.
        </p>
        <p>Your email must be verified before submitting.</p>
      </div>

      {error ? <AuthMessage>{error}</AuthMessage> : null}
      {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}

      {application ? (
        <div className="rounded-lg border px-4 py-3 text-sm">
          <p className="font-medium">
            Current status: {application.status.toLowerCase()}
          </p>
          <p className="mt-1 text-muted-foreground">
            Submitted {new Date(application.createdAt).toLocaleString()}
          </p>
          {application.status === "PENDING" ? (
            <p className="mt-2 text-muted-foreground">
              Your application is awaiting admin review. You cannot submit another
              while one is pending.
            </p>
          ) : null}
          {application.status === "APPROVED" ? (
            <p className="mt-2 text-muted-foreground">
              Your application was approved. Instructor access has been granted —
              refresh your session if role badges look stale.
            </p>
          ) : null}
          {application.status === "REJECTED" ? (
            <div className="mt-2 space-y-1 text-muted-foreground">
              <p>Your application was rejected. You may submit a new one below.</p>
              {application.reviewNotes ? (
                <p>
                  Review notes:{" "}
                  <span className="text-foreground">{application.reviewNotes}</span>
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <AuthMessage tone="info">
          You have not submitted an instructor application yet.
        </AuthMessage>
      )}

      {canSubmit ? (
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="specialty">Specialty</Label>
              <Input
                id="specialty"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                maxLength={200}
                disabled={pending}
                required
                minLength={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="years">Years of experience</Label>
              <Input
                id="years"
                type="number"
                min={0}
                max={50}
                step={1}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                disabled={pending}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="portfolio">Portfolio URL</Label>
              <Input
                id="portfolio"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://"
                disabled={pending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="linkedin">LinkedIn URL</Label>
              <Input
                id="linkedin"
                value={linkedInUrl}
                onChange={(e) => setLinkedInUrl(e.target.value)}
                placeholder="https://"
                disabled={pending}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={32}
                disabled={pending}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="qualifications">Qualifications</Label>
            <Textarea
              id="qualifications"
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
              rows={4}
              disabled={pending}
              required
              minLength={MIN_LEN}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="experience">Experience</Label>
            <Textarea
              id="experience"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              rows={4}
              disabled={pending}
              required
              minLength={MIN_LEN}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="motivation">Motivation</Label>
            <Textarea
              id="motivation"
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              rows={4}
              disabled={pending}
              required
              minLength={MIN_LEN}
            />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Submitting…" : "Submit application"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
