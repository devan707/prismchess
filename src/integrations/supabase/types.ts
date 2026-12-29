export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      ai_credits: {
        Row: {
          created_at: string
          credits: number
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: number
          used?: number
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      ai_daily_use: {
        Row: {
          calls: number
          day: string
          who: string
        }
        ComputedFields: never
        Insert: {
          calls?: number
          day?: string
          who: string
        }
        Update: {
          calls?: number
          day?: string
          who?: string
        }
        Relationships: []
      }
      ai_playbook_stats: {
        Row: {
          ai_draws: number
          ai_losses: number
          ai_wins: number
          games: number
          opening_book: NonNullable<Json>
          piece_trade_outcomes: NonNullable<Json>
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          ai_draws?: number
          ai_losses?: number
          ai_wins?: number
          games?: number
          opening_book?: NonNullable<Json>
          piece_trade_outcomes?: NonNullable<Json>
          updated_at?: string
          variant_id: string
        }
        Update: {
          ai_draws?: number
          ai_losses?: number
          ai_wins?: number
          games?: number
          opening_book?: NonNullable<Json>
          piece_trade_outcomes?: NonNullable<Json>
          updated_at?: string
          variant_id?: string
        }
        Relationships: []
      }
      ai_training_games: {
        Row: {
          ai_color: string
          created_at: string
          difficulty: string
          id: string
          move_count: number
          moves: NonNullable<Json>
          result: string
          user_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          ai_color: string
          created_at?: string
          difficulty: string
          id?: string
          move_count?: number
          moves?: NonNullable<Json>
          result: string
          user_id: string
          variant_id: string
        }
        Update: {
          ai_color?: string
          created_at?: string
          difficulty?: string
          id?: string
          move_count?: number
          moves?: NonNullable<Json>
          result?: string
          user_id?: string
          variant_id?: string
        }
        Relationships: []
      }
      ai_use: {
        Row: {
          day: string
          uses: number
          what: string
        }
        ComputedFields: never
        Insert: {
          day: string
          uses?: number
          what: string
        }
        Update: {
          day?: string
          uses?: number
          what?: string
        }
        Relationships: []
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          active: boolean
          body: string
          created_at: string
          created_by: string | null
          cta_href: string | null
          cta_label: string | null
          forum_topic_id: string | null
          id: string
          kind: string
          pictures: NonNullable<Json>
          pinned: boolean
          published_at: string
          title: string
          to_forum: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          created_at?: string
          created_by?: string | null
          cta_href?: string | null
          cta_label?: string | null
          forum_topic_id?: string | null
          id?: string
          kind?: string
          pictures?: NonNullable<Json>
          pinned?: boolean
          published_at?: string
          title: string
          to_forum?: boolean
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          created_by?: string | null
          cta_href?: string | null
          cta_label?: string | null
          forum_topic_id?: string | null
          id?: string
          kind?: string
          pictures?: NonNullable<Json>
          pinned?: boolean
          published_at?: string
          title?: string
          to_forum?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_forum_topic_id_fkey"
            columns: ["forum_topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      art_uploads: {
        Row: {
          bytes: number | null
          created_at: string
          failed_checks: number
          id: string
          kind: string
          looks_like: string | null
          next_check_at: string | null
          owner_id: string
          path: string
          reviewed_at: string | null
          reviewed_by: string | null
          second_look_at: string | null
          status: string
          target_id: string
          verdict: string | null
          verdict_kind: string | null
          verdict_reason: string | null
        }
        ComputedFields: never
        Insert: {
          bytes?: number | null
          created_at?: string
          failed_checks?: number
          id?: string
          kind: string
          looks_like?: string | null
          next_check_at?: string | null
          owner_id: string
          path: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          second_look_at?: string | null
          status?: string
          target_id: string
          verdict?: string | null
          verdict_kind?: string | null
          verdict_reason?: string | null
        }
        Update: {
          bytes?: number | null
          created_at?: string
          failed_checks?: number
          id?: string
          kind?: string
          looks_like?: string | null
          next_check_at?: string | null
          owner_id?: string
          path?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          second_look_at?: string | null
          status?: string
          target_id?: string
          verdict?: string | null
          verdict_kind?: string | null
          verdict_reason?: string | null
        }
        Relationships: []
      }
      badges: {
        Row: {
          claim_from: string | null
          claim_until: string | null
          gift: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          claim_from?: string | null
          claim_until?: string | null
          gift?: string | null
          id: string
        }
        Update: {
          claim_from?: string | null
          claim_until?: string | null
          gift?: string | null
          id?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      builtin_games: {
        Row: {
          comment_count: number
          id: string
          like_count: number
          play_count: number
          rating_count: number
          rating_sum: number
        }
        ComputedFields: never
        Insert: {
          comment_count?: number
          id: string
          like_count?: number
          play_count?: number
          rating_count?: number
          rating_sum?: number
        }
        Update: {
          comment_count?: number
          id?: string
          like_count?: number
          play_count?: number
          rating_count?: number
          rating_sum?: number
        }
        Relationships: []
      }
      builtin_likes: {
        Row: {
          builtin_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          builtin_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          builtin_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "builtin_likes_builtin_id_fkey"
            columns: ["builtin_id"]
            isOneToOne: false
            referencedRelation: "builtin_games"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "game_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      creation_plays: {
        Row: {
          item_id: string
          kind: string
          notified_plays: number
          owner_id: string
          plays: number
        }
        ComputedFields: never
        Insert: {
          item_id: string
          kind: string
          notified_plays?: number
          owner_id: string
          plays?: number
        }
        Update: {
          item_id?: string
          kind?: string
          notified_plays?: number
          owner_id?: string
          plays?: number
        }
        Relationships: []
      }
      custom_pieces: {
        Row: {
          author_id: string
          comment_count: number
          comments_off: boolean
          created_at: string
          def: NonNullable<Json>
          description: string
          id: string
          image_path: string | null
          image_url: string | null
          is_featured: boolean
          is_hidden: boolean
          like_count: number
          movement_summary: string | null
          name: string
          play_count: number
          remixed_from_id: string | null
          slug: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comment_count?: number
          comments_off?: boolean
          created_at?: string
          def: NonNullable<Json>
          description?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_featured?: boolean
          is_hidden?: boolean
          like_count?: number
          movement_summary?: string | null
          name: string
          play_count?: number
          remixed_from_id?: string | null
          slug: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          comment_count?: number
          comments_off?: boolean
          created_at?: string
          def?: NonNullable<Json>
          description?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_featured?: boolean
          is_hidden?: boolean
          like_count?: number
          movement_summary?: string | null
          name?: string
          play_count?: number
          remixed_from_id?: string | null
          slug?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_pieces_remixed_from_id_fkey"
            columns: ["remixed_from_id"]
            isOneToOne: false
            referencedRelation: "custom_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a?: string
          user_b?: string
        }
        Relationships: []
      }
      email_subscribers: {
        Row: {
          confirmed_at: string | null
          created_at: string
          email: string
          id: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          email: string
          id?: string
          unsubscribed_at?: string | null
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      forum_likes: {
        Row: {
          created_at: string
          id: string
          target_id: string
          target_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: []
      }
      forum_reactions: {
        Row: {
          code: string
          created_at: string
          id: number
          reply_id: string | null
          topic_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: never
          reply_id?: string | null
          topic_id?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: never
          reply_id?: string | null
          topic_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_reactions_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_reactions_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_replies: {
        Row: {
          author_id: string
          body: string
          created_at: string
          edited_at: string | null
          id: string
          is_hidden: boolean
          like_count: number
          reaction_counts: NonNullable<Json>
          shared_builtin_id: string | null
          shared_game_id: string | null
          shared_piece_id: string | null
          topic_id: string
          under: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          is_hidden?: boolean
          like_count?: number
          reaction_counts?: NonNullable<Json>
          shared_builtin_id?: string | null
          shared_game_id?: string | null
          shared_piece_id?: string | null
          topic_id: string
          under?: string[]
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          is_hidden?: boolean
          like_count?: number
          reaction_counts?: NonNullable<Json>
          shared_builtin_id?: string | null
          shared_game_id?: string | null
          shared_piece_id?: string | null
          topic_id?: string
          under?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_shared_builtin_id_fkey"
            columns: ["shared_builtin_id"]
            isOneToOne: false
            referencedRelation: "builtin_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_shared_game_id_fkey"
            columns: ["shared_game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_shared_piece_id_fkey"
            columns: ["shared_piece_id"]
            isOneToOne: false
            referencedRelation: "custom_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_topics: {
        Row: {
          author_id: string
          body: string
          category: string | null
          created_at: string
          edited_at: string | null
          id: string
          is_announcement: boolean
          is_featured: boolean
          is_hidden: boolean
          is_pinned: boolean
          is_showcase: boolean
          last_activity_at: string
          like_count: number
          pictures: NonNullable<Json>
          reaction_counts: NonNullable<Json>
          reply_count: number
          shared_builtin_id: string | null
          shared_design: Json | null
          shared_design_name: string | null
          shared_game_id: string | null
          shared_piece_id: string | null
          shared_position: Json | null
          title: string
          update_kind: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          category?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          is_announcement?: boolean
          is_featured?: boolean
          is_hidden?: boolean
          is_pinned?: boolean
          is_showcase?: boolean
          last_activity_at?: string
          like_count?: number
          pictures?: NonNullable<Json>
          reaction_counts?: NonNullable<Json>
          reply_count?: number
          shared_builtin_id?: string | null
          shared_design?: Json | null
          shared_design_name?: string | null
          shared_game_id?: string | null
          shared_piece_id?: string | null
          shared_position?: Json | null
          title: string
          update_kind?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          category?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          is_announcement?: boolean
          is_featured?: boolean
          is_hidden?: boolean
          is_pinned?: boolean
          is_showcase?: boolean
          last_activity_at?: string
          like_count?: number
          pictures?: NonNullable<Json>
          reaction_counts?: NonNullable<Json>
          reply_count?: number
          shared_builtin_id?: string | null
          shared_design?: Json | null
          shared_design_name?: string | null
          shared_game_id?: string | null
          shared_piece_id?: string | null
          shared_position?: Json | null
          title?: string
          update_kind?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_topics_shared_builtin_id_fkey"
            columns: ["shared_builtin_id"]
            isOneToOne: false
            referencedRelation: "builtin_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_topics_shared_game_id_fkey"
            columns: ["shared_game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_topics_shared_piece_id_fkey"
            columns: ["shared_piece_id"]
            isOneToOne: false
            referencedRelation: "custom_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          created_at: string
          id: string
          requested_by: string
          status: string
          updated_at: string
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          requested_by: string
          status?: string
          updated_at?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          requested_by?: string
          status?: string
          updated_at?: string
          user_a?: string
          user_b?: string
        }
        Relationships: []
      }
      game_comments: {
        Row: {
          author_id: string
          body: string
          builtin_id: string | null
          created_at: string
          game_id: string | null
          id: string
          is_hidden: boolean
          like_count: number
          parent_id: string | null
          piece_id: string | null
          reply_to: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          builtin_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          is_hidden?: boolean
          like_count?: number
          parent_id?: string | null
          piece_id?: string | null
          reply_to?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          builtin_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          is_hidden?: boolean
          like_count?: number
          parent_id?: string | null
          piece_id?: string | null
          reply_to?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_comments_builtin_id_fkey"
            columns: ["builtin_id"]
            isOneToOne: false
            referencedRelation: "builtin_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_comments_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "game_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_comments_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "custom_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_comments_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "game_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      game_likes: {
        Row: {
          created_at: string
          game_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          game_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_likes_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_opponents: {
        Row: {
          game_id: string
          training: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          game_id: string
          training: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          game_id?: string
          training?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_opponents_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: true
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_people: {
        Row: {
          game_id: string
          who: string
        }
        ComputedFields: never
        Insert: {
          game_id: string
          who: string
        }
        Update: {
          game_id?: string
          who?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_people_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_ratings: {
        Row: {
          builtin_id: string | null
          created_at: string
          game_id: string | null
          id: string
          note: string
          prisms: number
          updated_at: string
          user_id: string
          why: string | null
        }
        ComputedFields: never
        Insert: {
          builtin_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          note?: string
          prisms: number
          updated_at?: string
          user_id: string
          why?: string | null
        }
        Update: {
          builtin_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          note?: string
          prisms?: number
          updated_at?: string
          user_id?: string
          why?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_ratings_builtin_id_fkey"
            columns: ["builtin_id"]
            isOneToOne: false
            referencedRelation: "builtin_games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_ratings_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
      }
      match_chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          match_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          match_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          match_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_chat_messages_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_events: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          kind: string
          match_id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          kind: string
          match_id: string
          payload?: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          kind?: string
          match_id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "match_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_moves: {
        Row: {
          actor_id: string
          id: string
          match_id: string
          move: NonNullable<Json>
          played_at: string
          ply: number
          time_left_ms: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          id?: string
          match_id: string
          move: NonNullable<Json>
          played_at?: string
          ply: number
          time_left_ms: number
        }
        Update: {
          actor_id?: string
          id?: string
          match_id?: string
          move?: NonNullable<Json>
          played_at?: string
          ply?: number
          time_left_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_moves_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          black_time_ms: number
          created_at: string
          design: NonNullable<Json>
          design_name: string
          expires_at: string | null
          finished_at: string | null
          guest_id: string | null
          host_color: string
          host_id: string
          id: string
          last_clock_update_at: string | null
          rated: boolean
          ready_b: boolean
          ready_w: boolean
          result: string | null
          result_reason: string | null
          share_token: string
          started_at: string | null
          status: string
          time_control: string
          turn: string
          updated_at: string
          visibility: string
          white_time_ms: number
        }
        ComputedFields: never
        Insert: {
          black_time_ms: number
          created_at?: string
          design: NonNullable<Json>
          design_name?: string
          expires_at?: string | null
          finished_at?: string | null
          guest_id?: string | null
          host_color?: string
          host_id: string
          id?: string
          last_clock_update_at?: string | null
          rated?: boolean
          ready_b?: boolean
          ready_w?: boolean
          result?: string | null
          result_reason?: string | null
          share_token?: string
          started_at?: string | null
          status?: string
          time_control: string
          turn?: string
          updated_at?: string
          visibility?: string
          white_time_ms: number
        }
        Update: {
          black_time_ms?: number
          created_at?: string
          design?: NonNullable<Json>
          design_name?: string
          expires_at?: string | null
          finished_at?: string | null
          guest_id?: string | null
          host_color?: string
          host_id?: string
          id?: string
          last_clock_update_at?: string | null
          rated?: boolean
          ready_b?: boolean
          ready_w?: boolean
          result?: string | null
          result_reason?: string | null
          share_token?: string
          started_at?: string | null
          status?: string
          time_control?: string
          turn?: string
          updated_at?: string
          visibility?: string
          white_time_ms?: number
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          metadata: NonNullable<Json>
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          link?: string | null
          metadata?: NonNullable<Json>
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          metadata?: NonNullable<Json>
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      piece_ability_requests: {
        Row: {
          admin_note: string | null
          author_id: string
          created_at: string
          id: string
          piece_id: string | null
          request_text: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          author_id: string
          created_at?: string
          id?: string
          piece_id?: string | null
          request_text: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          author_id?: string
          created_at?: string
          id?: string
          piece_id?: string | null
          request_text?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_ability_requests_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "custom_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      piece_likes: {
        Row: {
          created_at: string
          piece_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          piece_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          piece_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_likes_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "custom_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      play_notice_log: {
        Row: {
          last_sent_at: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          last_sent_at?: string
          owner_id: string
        }
        Update: {
          last_sent_at?: string
          owner_id?: string
        }
        Relationships: []
      }
      player_badges: {
        Row: {
          badge: string
          earned_at: string
          gift: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge: string
          earned_at?: string
          gift?: string | null
          user_id: string
        }
        Update: {
          badge?: string
          earned_at?: string
          gift?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_badges_badge_fkey"
            columns: ["badge"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_badges_badge_gift_fkey"
            columns: ["badge", "gift"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id", "gift"]
          },
        ]
      }
      player_levels: {
        Row: {
          level: number
          noticed_plays: number
          plays: number
          points: number
          sets: string[]
          shown_plays: number
          sources: NonNullable<Json>
          told: NonNullable<Json>
          told_level: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          level?: number
          noticed_plays?: number
          plays?: number
          points?: number
          sets?: string[]
          shown_plays?: number
          sources?: NonNullable<Json>
          told?: NonNullable<Json>
          told_level?: number
          user_id: string
        }
        Update: {
          level?: number
          noticed_plays?: number
          plays?: number
          points?: number
          sets?: string[]
          shown_plays?: number
          sources?: NonNullable<Json>
          told?: NonNullable<Json>
          told_level?: number
          user_id?: string
        }
        Relationships: []
      }
      private_games: {
        Row: {
          files: NonNullable<Json>
          id: string
          key: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          files: NonNullable<Json>
          id?: string
          key: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          files?: NonNullable<Json>
          id?: string
          key?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      profile_favorites: {
        Row: {
          item_id: string
          kind: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          kind: string
          position: number
          user_id: string
        }
        Update: {
          item_id?: string
          kind?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age_confirmed: boolean
          answer_email_opt_in: boolean
          avatar: string | null
          avatar_url: string | null
          community_updates_opt_in: boolean
          created_at: string
          display_name: string | null
          email_choice_at: string | null
          gameplay_notify_opt_in: boolean
          id: string
          is_founder: boolean
          look_prefs: Json | null
          marketing_opt_in: boolean
          message_email_opt_in: boolean
          onboarded: boolean
          play_email_opt_in: boolean
          privacy_version: string | null
          show_stats: boolean
          suspended_until: string | null
          tos_accepted_at: string | null
          tos_version: string | null
          updated_at: string
          username: string
          welcomed_at: string | null
        }
        ComputedFields: never
        Insert: {
          age_confirmed?: boolean
          answer_email_opt_in?: boolean
          avatar?: string | null
          avatar_url?: string | null
          community_updates_opt_in?: boolean
          created_at?: string
          display_name?: string | null
          email_choice_at?: string | null
          gameplay_notify_opt_in?: boolean
          id: string
          is_founder?: boolean
          look_prefs?: Json | null
          marketing_opt_in?: boolean
          message_email_opt_in?: boolean
          onboarded?: boolean
          play_email_opt_in?: boolean
          privacy_version?: string | null
          show_stats?: boolean
          suspended_until?: string | null
          tos_accepted_at?: string | null
          tos_version?: string | null
          updated_at?: string
          username: string
          welcomed_at?: string | null
        }
        Update: {
          age_confirmed?: boolean
          answer_email_opt_in?: boolean
          avatar?: string | null
          avatar_url?: string | null
          community_updates_opt_in?: boolean
          created_at?: string
          display_name?: string | null
          email_choice_at?: string | null
          gameplay_notify_opt_in?: boolean
          id?: string
          is_founder?: boolean
          look_prefs?: Json | null
          marketing_opt_in?: boolean
          message_email_opt_in?: boolean
          onboarded?: boolean
          play_email_opt_in?: boolean
          privacy_version?: string | null
          show_stats?: boolean
          suspended_until?: string | null
          tos_accepted_at?: string | null
          tos_version?: string | null
          updated_at?: string
          username?: string
          welcomed_at?: string | null
        }
        Relationships: []
      }
      published_games: {
        Row: {
          author_id: string
          comment_count: number
          comments_off: boolean
          cover_url: string | null
          created_at: string
          description: string
          design: NonNullable<Json>
          id: string
          is_featured: boolean
          is_hidden: boolean
          like_count: number
          name: string
          play_count: number
          rating_count: number
          rating_sum: number
          remixed_from_id: string | null
          slug: string
          tutorial: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comment_count?: number
          comments_off?: boolean
          cover_url?: string | null
          created_at?: string
          description?: string
          design: NonNullable<Json>
          id?: string
          is_featured?: boolean
          is_hidden?: boolean
          like_count?: number
          name: string
          play_count?: number
          rating_count?: number
          rating_sum?: number
          remixed_from_id?: string | null
          slug: string
          tutorial?: Json | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          comment_count?: number
          comments_off?: boolean
          cover_url?: string | null
          created_at?: string
          description?: string
          design?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          is_hidden?: boolean
          like_count?: number
          name?: string
          play_count?: number
          rating_count?: number
          rating_sum?: number
          remixed_from_id?: string | null
          slug?: string
          tutorial?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "published_games_remixed_from_id_fkey"
            columns: ["remixed_from_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key: string
          window_start?: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          design_family: string
          games_played: number
          id: string
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          design_family?: string
          games_played?: number
          id?: string
          rating?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          design_family?: string
          games_played?: number
          id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: string
          reporter_id: string
          resolution: string | null
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolution?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolution?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      solo_games: {
        Row: {
          created_at: string
          design: NonNullable<Json>
          design_name: string
          difficulty: string
          ended_at: string
          human_color: string
          id: string
          moves: NonNullable<Json>
          ply_count: number
          result: string
          result_reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          design: NonNullable<Json>
          design_name: string
          difficulty: string
          ended_at?: string
          human_color: string
          id?: string
          moves?: NonNullable<Json>
          ply_count?: number
          result: string
          result_reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          design?: NonNullable<Json>
          design_name?: string
          difficulty?: string
          ended_at?: string
          human_color?: string
          id?: string
          moves?: NonNullable<Json>
          ply_count?: number
          result?: string
          result_reason?: string
          user_id?: string
        }
        Relationships: []
      }
      support_answers: {
        Row: {
          body: string
          created_at: string
          id: string
          message_id: string
          seen_at: string | null
          sent_by: string | null
          via: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          message_id: string
          seen_at?: string | null
          sent_by?: string | null
          via: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          message_id?: string
          seen_at?: string | null
          sent_by?: string | null
          via?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_answers_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "support_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          created_at: string
          forum_topic_id: string | null
          id: string
          message: string
          reply_email: string | null
          reply_key_hash: string | null
          reply_until: string | null
          status: string
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          forum_topic_id?: string | null
          id?: string
          message: string
          reply_email?: string | null
          reply_key_hash?: string | null
          reply_until?: string | null
          status?: string
          topic: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          forum_topic_id?: string | null
          id?: string
          message?: string
          reply_email?: string | null
          reply_key_hash?: string | null
          reply_until?: string | null
          status?: string
          topic?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_forum_topic_id_fkey"
            columns: ["forum_topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_suggestions: {
        Row: {
          body: string
          created_at: string
          id: string
          shared_design: Json | null
          shared_design_name: string | null
          status: string
          suggester_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          shared_design?: Json | null
          shared_design_name?: string | null
          status?: string
          suggester_id: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          shared_design?: Json | null
          shared_design_name?: string | null
          status?: string
          suggester_id?: string
          title?: string
        }
        Relationships: []
      }
      use_limits: {
        Row: {
          most: number
          seconds: number
          what: string
        }
        ComputedFields: never
        Insert: {
          most: number
          seconds: number
          what: string
        }
        Update: {
          most?: number
          seconds?: number
          what?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      variant_plays: {
        Row: {
          created_at: string
          id: string
          plays: number
          updated_at: string
          user_id: string
          variant_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          plays?: number
          updated_at?: string
          user_id: string
          variant_key: string
        }
        Update: {
          created_at?: string
          id?: string
          plays?: number
          updated_at?: string
          user_id?: string
          variant_key?: string
        }
        Relationships: []
      }
    }
    Views: {
      variant_play_stats: {
        Row: {
          total_plays: number | null
          unique_players: number | null
          variant_key: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_list_users: {
        Args: { _q?: string }
        Returns: {
          created_at: string
          display_name: string
          id: string
          suspended_until: string
          username: string
        }[]
      }
      are_friends: { Args: { _a: string; _b: string }; Returns: boolean }
      badge_counts: { Args: { _user: string }; Returns: Json }
      blank_emails: { Args: { _text: string }; Returns: string }
      check_in: {
        Args: { _all_sets?: number; _set?: string; _user: string }
        Returns: Json
      }
      claim_ai_call: {
        Args: { _limit: number; _total: number; _who: string }
        Returns: boolean
      }
      claim_badge: { Args: { _badge: string }; Returns: string }
      claim_play_notices: {
        Args: { _limit?: number }
        Returns: {
          kind: string
          name: string
          new_plays: number
          owner_id: string
          slug: string
        }[]
      }
      cleanup_idle_guests: { Args: Record<PropertyKey, never>; Returns: number }
      count_comments: {
        Args: { _builtin: string; _game: string; _piece: string }
        Returns: undefined
      }
      count_play: {
        Args: {
          _builtin_id: string
          _game_id: string
          _piece_def_ids: string[]
          _player: string
          _who: string
        }
        Returns: undefined
      }
      count_play_for_makers: {
        Args: {
          _builtin_id: string
          _game_id: string
          _piece_def_ids: string[]
          _player: string
          _who: string
        }
        Returns: {
          kind: string
          link: string
          maker: string
          name: string
        }[]
      }
      current_user_is_staff: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      current_user_suspended: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      earned_badges: {
        Args: { _all_sets: number; c: Json }
        Returns: {
          badge: string
        }[]
      }
      finished_games: {
        Args: { _user: string }
        Returns: {
          counts: boolean
          difficulty: string
          ended: string
          id: string
          moves: number
          reason: string
          with_person: boolean
          won: boolean
        }[]
      }
      forum_author_name: { Args: { _id: string }; Returns: string }
      forum_post_reported: {
        Args: { _id: string; _type: string }
        Returns: boolean
      }
      get_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_confirmed: boolean
          answer_email_opt_in: boolean
          avatar: string | null
          avatar_url: string | null
          community_updates_opt_in: boolean
          created_at: string
          display_name: string | null
          email_choice_at: string | null
          gameplay_notify_opt_in: boolean
          id: string
          is_founder: boolean
          look_prefs: Json | null
          marketing_opt_in: boolean
          message_email_opt_in: boolean
          onboarded: boolean
          play_email_opt_in: boolean
          privacy_version: string | null
          show_stats: boolean
          suspended_until: string | null
          tos_accepted_at: string | null
          tos_version: string | null
          updated_at: string
          username: string
          welcomed_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_accepted_terms: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_slur: { Args: { _text: string }; Returns: boolean }
      is_blocked_either: { Args: { _a: string; _b: string }; Returns: boolean }
      is_guest: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_match_participant: {
        Args: { _match_id: string; _user_id: string }
        Returns: boolean
      }
      latest_update: { Args: Record<PropertyKey, never>; Returns: Json }
      level_for: { Args: { _points: number }; Returns: number }
      log_admin_action: {
        Args: {
          _action: string
          _details?: Json
          _target_id: string
          _target_type: string
        }
        Returns: string
      }
      my_ai_credits: { Args: { _user: string }; Returns: number }
      notice_plays: {
        Args: { _kind: string; _link: string; _maker: string; _name: string }
        Returns: undefined
      }
      player_page: { Args: { _username: string }; Returns: Json }
      point_sources: { Args: { _user: string }; Returns: Json }
      public_forum_topic: { Args: { _id: string }; Returns: Json }
      public_forum_topics: {
        Args: { _category?: string; _limit?: number; _offset?: number }
        Returns: Json
      }
      record_creation_plays: {
        Args: { _game_id: string; _piece_def_ids: string[]; _player: string }
        Returns: undefined
      }
      refresh_player: {
        Args: { _all_sets?: number; _quiet?: boolean; _user: string }
        Returns: Json
      }
      return_ai_credit: { Args: { _user: string }; Returns: number }
      said_since_joined: {
        Args: { _at: string; _match_id: string }
        Returns: boolean
      }
      set_profile_favorites: {
        Args: { _ids: string[]; _kinds: string[] }
        Returns: undefined
      }
      share_active_match: { Args: { _a: string; _b: string }; Returns: boolean }
      staff_wrote_to_me: { Args: { _thread_id: string }; Returns: boolean }
      take_ai_credit: { Args: { _user: string }; Returns: number }
      take_ai_use: {
        Args: { _day_max: number; _month_max?: number; _what: string }
        Returns: string
      }
      take_rate_limit: {
        Args: { _key: string; _max: number; _seconds: number }
        Returns: boolean
      }
      tidy_player_email: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
