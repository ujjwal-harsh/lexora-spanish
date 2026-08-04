export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          id: string;
          title: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          title: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          title?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: string;
          meta: Json | null;
          target_id: string | null;
          target_table: string | null;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          meta?: Json | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          meta?: Json | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Relationships: [];
      };
      cards: {
        Row: {
          created_at: string;
          direction: Database["public"]["Enums"]["card_direction"];
          due_at: string;
          ease: number;
          id: string;
          interval_days: number;
          lapses: number;
          last_reviewed_at: string | null;
          repetitions: number;
          state: Database["public"]["Enums"]["card_state"];
          updated_at: string;
          user_id: string;
          word_id: string;
        };
        Insert: {
          created_at?: string;
          direction?: Database["public"]["Enums"]["card_direction"];
          due_at?: string;
          ease?: number;
          id?: string;
          interval_days?: number;
          lapses?: number;
          last_reviewed_at?: string | null;
          repetitions?: number;
          state?: Database["public"]["Enums"]["card_state"];
          updated_at?: string;
          user_id: string;
          word_id: string;
        };
        Update: {
          created_at?: string;
          direction?: Database["public"]["Enums"]["card_direction"];
          due_at?: string;
          ease?: number;
          id?: string;
          interval_days?: number;
          lapses?: number;
          last_reviewed_at?: string | null;
          repetitions?: number;
          state?: Database["public"]["Enums"]["card_state"];
          updated_at?: string;
          user_id?: string;
          word_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cards_word_id_fkey";
            columns: ["word_id"];
            isOneToOne: false;
            referencedRelation: "words";
            referencedColumns: ["id"];
          },
        ];
      };
      collection_words: {
        Row: {
          collection_id: string;
          created_at: string;
          word_id: string;
        };
        Insert: {
          collection_id: string;
          created_at?: string;
          word_id: string;
        };
        Update: {
          collection_id?: string;
          created_at?: string;
          word_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collection_words_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_words_word_id_fkey";
            columns: ["word_id"];
            isOneToOne: false;
            referencedRelation: "words";
            referencedColumns: ["id"];
          },
        ];
      };
      collections: {
        Row: {
          color: string | null;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          color?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          daily_goal: number;
          display_name: string | null;
          id: string;
          last_review_date: string | null;
          streak_current: number;
          streak_longest: number;
          theme: string;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          daily_goal?: number;
          display_name?: string | null;
          id: string;
          last_review_date?: string | null;
          streak_current?: number;
          streak_longest?: number;
          theme?: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          daily_goal?: number;
          display_name?: string | null;
          id?: string;
          last_review_date?: string | null;
          streak_current?: number;
          streak_longest?: number;
          theme?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          card_id: string;
          grade: number;
          id: string;
          new_interval_days: number | null;
          prev_interval_days: number | null;
          response_ms: number | null;
          reviewed_at: string;
          user_id: string;
        };
        Insert: {
          card_id: string;
          grade: number;
          id?: string;
          new_interval_days?: number | null;
          prev_interval_days?: number | null;
          response_ms?: number | null;
          reviewed_at?: string;
          user_id: string;
        };
        Update: {
          card_id?: string;
          grade?: number;
          id?: string;
          new_interval_days?: number | null;
          prev_interval_days?: number | null;
          response_ms?: number | null;
          reviewed_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "cards";
            referencedColumns: ["id"];
          },
        ];
      };
      submissions: {
        Row: {
          admin_notes: string | null;
          created_at: string;
          id: string;
          payload: Json;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["word_status"];
          user_id: string;
        };
        Insert: {
          admin_notes?: string | null;
          created_at?: string;
          id?: string;
          payload: Json;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["word_status"];
          user_id: string;
        };
        Update: {
          admin_notes?: string | null;
          created_at?: string;
          id?: string;
          payload?: Json;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["word_status"];
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      words: {
        Row: {
          antonyms: string[] | null;
          approved_by: string | null;
          audio_url: string | null;
          conjugation: Json | null;
          created_at: string;
          difficulty: Database["public"]["Enums"]["difficulty"] | null;
          english: string;
          example_en: string | null;
          example_es: string | null;
          favorite: boolean;
          frequency: number | null;
          gender: Database["public"]["Enums"]["gender"] | null;
          id: string;
          image_url: string | null;
          ipa: string | null;
          language: string;
          notes: string | null;
          part_of_speech: Database["public"]["Enums"]["pos"] | null;
          plural: string | null;
          pronunciation_text: string | null;
          source: string | null;
          spanish: string;
          status: Database["public"]["Enums"]["word_status"];
          synonyms: string[] | null;
          tags: string[] | null;
          updated_at: string;
          user_id: string;
          verb_type: string | null;
        };
        Insert: {
          antonyms?: string[] | null;
          approved_by?: string | null;
          audio_url?: string | null;
          conjugation?: Json | null;
          created_at?: string;
          difficulty?: Database["public"]["Enums"]["difficulty"] | null;
          english: string;
          example_en?: string | null;
          example_es?: string | null;
          favorite?: boolean;
          frequency?: number | null;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          image_url?: string | null;
          ipa?: string | null;
          language?: string;
          notes?: string | null;
          part_of_speech?: Database["public"]["Enums"]["pos"] | null;
          plural?: string | null;
          pronunciation_text?: string | null;
          source?: string | null;
          spanish: string;
          status?: Database["public"]["Enums"]["word_status"];
          synonyms?: string[] | null;
          tags?: string[] | null;
          updated_at?: string;
          user_id: string;
          verb_type?: string | null;
        };
        Update: {
          antonyms?: string[] | null;
          approved_by?: string | null;
          audio_url?: string | null;
          conjugation?: Json | null;
          created_at?: string;
          difficulty?: Database["public"]["Enums"]["difficulty"] | null;
          english?: string;
          example_en?: string | null;
          example_es?: string | null;
          favorite?: boolean;
          frequency?: number | null;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          image_url?: string | null;
          ipa?: string | null;
          language?: string;
          notes?: string | null;
          part_of_speech?: Database["public"]["Enums"]["pos"] | null;
          plural?: string | null;
          pronunciation_text?: string | null;
          source?: string | null;
          spanish?: string;
          status?: Database["public"]["Enums"]["word_status"];
          synonyms?: string[] | null;
          tags?: string[] | null;
          updated_at?: string;
          user_id?: string;
          verb_type?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "student" | "admin";
      card_direction: "es_en" | "en_es" | "cloze";
      card_state: "new" | "learning" | "review" | "mastered";
      difficulty: "easy" | "medium" | "hard";
      gender: "masculine" | "feminine" | "neuter" | "none";
      pos:
        | "noun"
        | "verb"
        | "adjective"
        | "adverb"
        | "pronoun"
        | "preposition"
        | "conjunction"
        | "interjection"
        | "article"
        | "phrase"
        | "other";
      word_status: "pending" | "approved" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "admin"],
      card_direction: ["es_en", "en_es", "cloze"],
      card_state: ["new", "learning", "review", "mastered"],
      difficulty: ["easy", "medium", "hard"],
      gender: ["masculine", "feminine", "neuter", "none"],
      pos: [
        "noun",
        "verb",
        "adjective",
        "adverb",
        "pronoun",
        "preposition",
        "conjunction",
        "interjection",
        "article",
        "phrase",
        "other",
      ],
      word_status: ["pending", "approved", "rejected"],
    },
  },
} as const;
