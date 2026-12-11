import type { DatabaseSync } from "node:sqlite";
import type { RatingResult, SkillScoreInput, VersionedRatingConfig } from "@pickleball/core";

export interface StoredPeerAssessment {
  id: string;
  assessorProfileId: string;
  subjectName: string;
  subjectNote: string;
  matchType: "singles" | "doubles";
  partnerName: string;
  opponentNames: string;
  scoreFor: number | null;
  scoreAgainst: number | null;
  playedAt: string;
  overallRating: number;
  confidence: number;
  status: "preliminary" | "rated";
  ratingVersion: string;
  inputs: SkillScoreInput[];
  result: RatingResult;
  clientEventId: string;
  createdAt: string;
}

interface PeerAssessmentRow {
  id: string;
  assessor_profile_id: string;
  subject_name: string;
  subject_note: string;
  match_type: "singles" | "doubles";
  partner_name: string;
  opponent_names: string;
  score_for: number | null;
  score_against: number | null;
  played_at: string;
  overall_rating: number;
  confidence: number;
  status: "preliminary" | "rated";
  rating_version: string;
  inputs_json: string;
  result_json: string;
  client_event_id: string;
  created_at: string;
}

export class SqlitePeerAssessmentRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByClientEvent(assessorProfileId: string, clientEventId: string): StoredPeerAssessment | undefined {
    const row = this.db.prepare(
      "SELECT * FROM peer_assessments WHERE assessor_profile_id = ? AND client_event_id = ?",
    ).get(assessorProfileId, clientEventId) as unknown as PeerAssessmentRow | undefined;
    return row ? mapPeerAssessment(row) : undefined;
  }

  findById(assessorProfileId: string, id: string): StoredPeerAssessment | undefined {
    const row = this.db.prepare(
      "SELECT * FROM peer_assessments WHERE id = ? AND assessor_profile_id = ?",
    ).get(id, assessorProfileId) as unknown as PeerAssessmentRow | undefined;
    return row ? mapPeerAssessment(row) : undefined;
  }

  list(assessorProfileId: string): StoredPeerAssessment[] {
    const rows = this.db.prepare(
      "SELECT * FROM peer_assessments WHERE assessor_profile_id = ? ORDER BY created_at DESC, id DESC",
    ).all(assessorProfileId) as unknown as PeerAssessmentRow[];
    return rows.map(mapPeerAssessment);
  }

  insert(record: StoredPeerAssessment): void {
    this.db.prepare(`
      INSERT INTO peer_assessments(
        id, assessor_profile_id, subject_name, subject_note, match_type,
        partner_name, opponent_names, score_for, score_against, played_at,
        overall_rating, confidence, status, rating_version,
        inputs_json, result_json, client_event_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      record.id,
      record.assessorProfileId,
      record.subjectName,
      record.subjectNote,
      record.matchType,
      record.partnerName,
      record.opponentNames,
      record.scoreFor,
      record.scoreAgainst,
      record.playedAt,
      record.overallRating,
      record.confidence,
      record.status,
      record.ratingVersion,
      JSON.stringify(record.inputs),
      JSON.stringify(record.result),
      record.clientEventId,
      record.createdAt,
    );
  }

  getRatingConfig(version: string): VersionedRatingConfig | undefined {
    const row = this.db.prepare("SELECT config_json FROM rating_configs WHERE version = ?")
      .get(version) as unknown as { config_json: string } | undefined;
    return row ? JSON.parse(row.config_json) as VersionedRatingConfig : undefined;
  }
}

function mapPeerAssessment(row: PeerAssessmentRow): StoredPeerAssessment {
  return {
    id: row.id,
    assessorProfileId: row.assessor_profile_id,
    subjectName: row.subject_name,
    subjectNote: row.subject_note,
    matchType: row.match_type,
    partnerName: row.partner_name,
    opponentNames: row.opponent_names,
    scoreFor: row.score_for,
    scoreAgainst: row.score_against,
    playedAt: row.played_at,
    overallRating: row.overall_rating,
    confidence: row.confidence,
    status: row.status,
    ratingVersion: row.rating_version,
    inputs: JSON.parse(row.inputs_json) as SkillScoreInput[],
    result: JSON.parse(row.result_json) as RatingResult,
    clientEventId: row.client_event_id,
    createdAt: row.created_at,
  };
}
