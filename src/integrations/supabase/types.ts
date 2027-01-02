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
          publish_at: string | null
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
          publish_at?: string | null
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
          publish_at?: string | null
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
      chests: {
        Row: {
          asked: boolean
          came: number
          created_at: string
          daily: number
          extra: number
          filled_on: string
          fills_at: string | null
          had_part: boolean
          owed: number
          put_back: number
          size: number
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asked?: boolean
          came?: number
          created_at?: string
          daily?: number
          extra?: number
          filled_on?: string
          fills_at?: string | null
          had_part?: boolean
          owed?: number
          put_back?: number
          size?: number
          used?: number
          user_id: string
        }
        Update: {
          asked?: boolean
          came?: number
          created_at?: string
          daily?: number
          extra?: number
          filled_on?: string
          fills_at?: string | null
          had_part?: boolean
          owed?: number
          put_back?: number
          size?: number
          used?: number
          user_id?: string
        }
        Relationships: []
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
      community_chest: {
        Row: {
          enough_at: number
          filled_for: string | null
          low: boolean
          low_at: number
          one: boolean
          shards: number
        }
        ComputedFields: never
        Insert: {
          enough_at?: number
          filled_for?: string | null
          low?: boolean
          low_at?: number
          one?: boolean
          shards?: number
        }
        Update: {
          enough_at?: number
          filled_for?: string | null
          low?: boolean
          low_at?: number
          one?: boolean
          shards?: number
        }
        Relationships: []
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
          made_with: string[]
          movement_summary: string | null
          name: string
          play_count: number
          remixed_from_id: string | null
          slug: string
          updated_at: string
          visibility: string
          wish: string | null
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
          made_with?: string[]
          movement_summary?: string | null
          name: string
          play_count?: number
          remixed_from_id?: string | null
          slug: string
          updated_at?: string
          visibility?: string
          wish?: string | null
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
          made_with?: string[]
          movement_summary?: string | null
          name?: string
          play_count?: number
          remixed_from_id?: string | null
          slug?: string
          updated_at?: string
          visibility?: string
          wish?: string | null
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
      desk_notes: {
        Row: {
          advice: string | null
          approved_at: string | null
          build_state: string | null
          built_at: string | null
          created_at: string
          fit: string | null
          kind: string
          owner_note: string | null
          size: string | null
          target_id: string
          tries: number
          updated_at: string
          wants: string | null
        }
        ComputedFields: never
        Insert: {
          advice?: string | null
          approved_at?: string | null
          build_state?: string | null
          built_at?: string | null
          created_at?: string
          fit?: string | null
          kind: string
          owner_note?: string | null
          size?: string | null
          target_id: string
          tries?: number
          updated_at?: string
          wants?: string | null
        }
        Update: {
          advice?: string | null
          approved_at?: string | null
          build_state?: string | null
          built_at?: string | null
          created_at?: string
          fit?: string | null
          kind?: string
          owner_note?: string | null
          size?: string | null
          target_id?: string
          tries?: number
          updated_at?: string
          wants?: string | null
        }
        Relationships: []
      }
      dm_messages: {
        Row: {
          body: string
          created_at: string
          hearted_at: string | null
          id: string
          read_at: string | null
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          hearted_at?: string | null
          id?: string
          read_at?: string | null
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          hearted_at?: string | null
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
      drawing_styles: {
        Row: {
          created_at: string
          id: string
          look: NonNullable<Json>
          name: string
          sample: string
          thumb: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          look?: NonNullable<Json>
          name: string
          sample: string
          thumb: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          look?: NonNullable<Json>
          name?: string
          sample?: string
          thumb?: string
          user_id?: string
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
      feed_stats: {
        Row: {
          acts: number
          day: string
          item: string
          seconds: number
          views: number
        }
        ComputedFields: never
        Insert: {
          acts?: number
          day?: string
          item: string
          seconds?: number
          views?: number
        }
        Update: {
          acts?: number
          day?: string
          item?: string
          seconds?: number
          views?: number
        }
        Relationships: []
      }
      first_cover_drawings: {
        Row: {
          created_at: string
          drawing_id: string
          game_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drawing_id: string
          game_id: string
        }
        Update: {
          created_at?: string
          drawing_id?: string
          game_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "first_cover_drawings_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: true
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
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
          adaptation_note: string | null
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
          made_by: string | null
          maker_bumped_at: string | null
          missing_rule: string | null
          outside_key: string | null
          outside_url: string | null
          pictures: NonNullable<Json>
          rating_count: number
          rating_sum: number
          reaction_counts: NonNullable<Json>
          reply_count: number
          shared_builtin_id: string | null
          shared_design: Json | null
          shared_design_name: string | null
          shared_game_id: string | null
          shared_piece_id: string | null
          shared_position: Json | null
          stage: string | null
          test_question: string | null
          title: string
          update_kind: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adaptation_note?: string | null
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
          made_by?: string | null
          maker_bumped_at?: string | null
          missing_rule?: string | null
          outside_key?: string | null
          outside_url?: string | null
          pictures?: NonNullable<Json>
          rating_count?: number
          rating_sum?: number
          reaction_counts?: NonNullable<Json>
          reply_count?: number
          shared_builtin_id?: string | null
          shared_design?: Json | null
          shared_design_name?: string | null
          shared_game_id?: string | null
          shared_piece_id?: string | null
          shared_position?: Json | null
          stage?: string | null
          test_question?: string | null
          title: string
          update_kind?: string | null
          updated_at?: string
        }
        Update: {
          adaptation_note?: string | null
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
          made_by?: string | null
          maker_bumped_at?: string | null
          missing_rule?: string | null
          outside_key?: string | null
          outside_url?: string | null
          pictures?: NonNullable<Json>
          rating_count?: number
          rating_sum?: number
          reaction_counts?: NonNullable<Json>
          reply_count?: number
          shared_builtin_id?: string | null
          shared_design?: Json | null
          shared_design_name?: string | null
          shared_game_id?: string | null
          shared_piece_id?: string | null
          shared_position?: Json | null
          stage?: string | null
          test_question?: string | null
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
      friends_brought: {
        Row: {
          brought_by: string
          counts: boolean
          friend: string
          joined_at: string
          played_at: string | null
        }
        ComputedFields: never
        Insert: {
          brought_by: string
          counts?: boolean
          friend: string
          joined_at?: string
          played_at?: string | null
        }
        Update: {
          brought_by?: string
          counts?: boolean
          friend?: string
          joined_at?: string
          played_at?: string | null
        }
        Relationships: []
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
          liked_it: boolean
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
          liked_it?: boolean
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
          liked_it?: boolean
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
          topic_id: string | null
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
          topic_id?: string | null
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
          topic_id?: string | null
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
          {
            foreignKeyName: "game_ratings_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      gate_holds: {
        Row: {
          code: string
          fix: string
          held_at: string
          id: string
          kind: string
          maker_id: string | null
          says: string
          settled_at: string | null
          settled_by: string | null
          status: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          fix?: string
          held_at?: string
          id?: string
          kind: string
          maker_id?: string | null
          says?: string
          settled_at?: string | null
          settled_by?: string | null
          status: string
          target_id: string
        }
        Update: {
          code?: string
          fix?: string
          held_at?: string
          id?: string
          kind?: string
          maker_id?: string | null
          says?: string
          settled_at?: string | null
          settled_by?: string | null
          status?: string
          target_id?: string
        }
        Relationships: []
      }
      gifts: {
        Row: {
          bonus: number
          bonus_back: number
          cents: number
          charge: string | null
          given_at: string
          id: string
          live: boolean
          payment: string
          returned: number
          shards: number
          shards_back: number
          shared: number | null
          show_name: boolean
          starts: boolean
          user_id: string | null
          weekly: string | null
        }
        ComputedFields: never
        Insert: {
          bonus: number
          bonus_back?: number
          cents: number
          charge?: string | null
          given_at?: string
          id?: string
          live: boolean
          payment: string
          returned?: number
          shards: number
          shards_back?: number
          shared?: number | null
          show_name?: boolean
          starts?: boolean
          user_id?: string | null
          weekly?: string | null
        }
        Update: {
          bonus?: number
          bonus_back?: number
          cents?: number
          charge?: string | null
          given_at?: string
          id?: string
          live?: boolean
          payment?: string
          returned?: number
          shards?: number
          shards_back?: number
          shared?: number | null
          show_name?: boolean
          starts?: boolean
          user_id?: string | null
          weekly?: string | null
        }
        Relationships: []
      }
      giving_weeks: {
        Row: {
          monday: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          monday?: string
          user_id: string
        }
        Update: {
          monday?: string
          user_id?: string
        }
        Relationships: []
      }
      here_now: {
        Row: {
          seen_at: string
          who: string
        }
        ComputedFields: never
        Insert: {
          seen_at?: string
          who: string
        }
        Update: {
          seen_at?: string
          who?: string
        }
        Relationships: []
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
      my_opponents: {
        Row: {
          game: string
          training: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          game: string
          training: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          game?: string
          training?: NonNullable<Json>
          updated_at?: string
          user_id?: string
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
      npc_chat_cards: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reply_id: string | null
          rule_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reply_id?: string | null
          rule_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reply_id?: string | null
          rule_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "npc_chat_cards_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "dm_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "npc_chat_cards_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "npc_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "npc_chat_cards_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "npc_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      npc_replies: {
        Row: {
          asked_by: string | null
          asked_person_at: string | null
          body: string
          close_started: boolean
          created_at: string
          decided_at: string | null
          decided_by: string | null
          draft: string
          facts: string | null
          id: string
          kind: string
          liked: boolean
          note: string | null
          npc_id: string
          options: Json | null
          picked: string | null
          player_id: string | null
          post_after: string | null
          posted_at: string | null
          round: number
          status: string
          target_id: string
          title: string | null
          why: string
        }
        ComputedFields: never
        Insert: {
          asked_by?: string | null
          asked_person_at?: string | null
          body?: string
          close_started?: boolean
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          draft?: string
          facts?: string | null
          id?: string
          kind: string
          liked?: boolean
          note?: string | null
          npc_id: string
          options?: Json | null
          picked?: string | null
          player_id?: string | null
          post_after?: string | null
          posted_at?: string | null
          round?: number
          status: string
          target_id: string
          title?: string | null
          why?: string
        }
        Update: {
          asked_by?: string | null
          asked_person_at?: string | null
          body?: string
          close_started?: boolean
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          draft?: string
          facts?: string | null
          id?: string
          kind?: string
          liked?: boolean
          note?: string | null
          npc_id?: string
          options?: Json | null
          picked?: string | null
          player_id?: string | null
          post_after?: string | null
          posted_at?: string | null
          round?: number
          status?: string
          target_id?: string
          title?: string | null
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "npc_replies_npc_id_fkey"
            columns: ["npc_id"]
            isOneToOne: false
            referencedRelation: "npcs"
            referencedColumns: ["id"]
          },
        ]
      }
      npc_rules: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          npc_key: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          created_at?: string
          id?: string
          npc_key: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          npc_key?: string
        }
        Relationships: []
      }
      npc_voices: {
        Row: {
          cold: string
          how: string
          likes: string
          lines: string
          npc_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cold?: string
          how: string
          likes?: string
          lines?: string
          npc_key: string
          updated_at?: string
        }
        Update: {
          cold?: string
          how?: string
          likes?: string
          lines?: string
          npc_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      npcs: {
        Row: {
          alone_until: string | null
          id: string
          key: string
          on_duty: boolean
        }
        ComputedFields: never
        Insert: {
          alone_until?: string | null
          id: string
          key: string
          on_duty?: boolean
        }
        Update: {
          alone_until?: string | null
          id?: string
          key?: string
          on_duty?: boolean
        }
        Relationships: []
      }
      outside_opens: {
        Row: {
          created_at: string
          opened: boolean
          topic_id: string
          tried: boolean
          user_id: string | null
          who: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          opened?: boolean
          topic_id: string
          tried?: boolean
          user_id?: string | null
          who: string
        }
        Update: {
          created_at?: string
          opened?: boolean
          topic_id?: string
          tried?: boolean
          user_id?: string | null
          who?: string
        }
        Relationships: [
          {
            foreignKeyName: "outside_opens_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outside_opens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      paid_drawings: {
        Row: {
          created_at: string
          daily: number
          extra: number
          fixes: number
          id: string
          is_ask: boolean
          redraw: boolean
          redrawn_at: string | null
          thumb: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily: number
          extra: number
          fixes?: number
          id: string
          is_ask?: boolean
          redraw?: boolean
          redrawn_at?: string | null
          thumb?: boolean
          user_id?: string | null
        }
        Update: {
          created_at?: string
          daily?: number
          extra?: number
          fixes?: number
          id?: string
          is_ask?: boolean
          redraw?: boolean
          redrawn_at?: string | null
          thumb?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      paid_training: {
        Row: {
          created_at: string
          daily: number
          extra: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily: number
          extra: number
          user_id: string
        }
        Update: {
          created_at?: string
          daily?: number
          extra?: number
          user_id?: string
        }
        Relationships: []
      }
      piece_ability_requests: {
        Row: {
          admin_note: string | null
          asked_at: string | null
          author_id: string
          created_at: string
          details: Json | null
          heard_at: string | null
          id: string
          kind: string | null
          list_note: string | null
          list_same_as: string | null
          list_state: string | null
          list_told_at: string | null
          list_unclear: boolean
          piece_id: string | null
          request_text: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          talk: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          asked_at?: string | null
          author_id: string
          created_at?: string
          details?: Json | null
          heard_at?: string | null
          id?: string
          kind?: string | null
          list_note?: string | null
          list_same_as?: string | null
          list_state?: string | null
          list_told_at?: string | null
          list_unclear?: boolean
          piece_id?: string | null
          request_text: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          talk?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          asked_at?: string | null
          author_id?: string
          created_at?: string
          details?: Json | null
          heard_at?: string | null
          id?: string
          kind?: string | null
          list_note?: string | null
          list_same_as?: string | null
          list_state?: string | null
          list_told_at?: string | null
          list_unclear?: boolean
          piece_id?: string | null
          request_text?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          talk?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_ability_requests_list_same_as_fkey"
            columns: ["list_same_as"]
            isOneToOne: false
            referencedRelation: "piece_ability_requests"
            referencedColumns: ["id"]
          },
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
          featured: boolean
          gift: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge: string
          earned_at?: string
          featured?: boolean
          gift?: string | null
          user_id: string
        }
        Update: {
          badge?: string
          earned_at?: string
          featured?: boolean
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
          played: boolean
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
          played?: boolean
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
          played?: boolean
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
          turn_email_opt_in: boolean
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
          turn_email_opt_in?: boolean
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
          turn_email_opt_in?: boolean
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
          cover_draft: boolean
          cover_required: boolean
          cover_url: string | null
          created_at: string
          description: string
          design: NonNullable<Json>
          first_cover_at: string | null
          id: string
          is_featured: boolean
          is_hidden: boolean
          like_count: number
          made_with: string[]
          name: string
          original_url: string | null
          play_count: number
          rating_count: number
          rating_sum: number
          remixed_from_id: string | null
          slug: string
          tutorial: Json | null
          updated_at: string
          wish: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comment_count?: number
          comments_off?: boolean
          cover_draft?: boolean
          cover_required?: boolean
          cover_url?: string | null
          created_at?: string
          description?: string
          design: NonNullable<Json>
          first_cover_at?: string | null
          id?: string
          is_featured?: boolean
          is_hidden?: boolean
          like_count?: number
          made_with?: string[]
          name: string
          original_url?: string | null
          play_count?: number
          rating_count?: number
          rating_sum?: number
          remixed_from_id?: string | null
          slug: string
          tutorial?: Json | null
          updated_at?: string
          wish?: string | null
        }
        Update: {
          author_id?: string
          comment_count?: number
          comments_off?: boolean
          cover_draft?: boolean
          cover_required?: boolean
          cover_url?: string | null
          created_at?: string
          description?: string
          design?: NonNullable<Json>
          first_cover_at?: string | null
          id?: string
          is_featured?: boolean
          is_hidden?: boolean
          like_count?: number
          made_with?: string[]
          name?: string
          original_url?: string | null
          play_count?: number
          rating_count?: number
          rating_sum?: number
          remixed_from_id?: string | null
          slug?: string
          tutorial?: Json | null
          updated_at?: string
          wish?: string | null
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
      quest_records: {
        Row: {
          level: string
          ms: number | null
          quest: string
          sure_ms: number | null
          sure_turns: number | null
          tries: number
          turns: number | null
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          level: string
          ms?: number | null
          quest: string
          sure_ms?: number | null
          sure_turns?: number | null
          tries?: number
          turns?: number | null
          user_id: string
          wins?: number
        }
        Update: {
          level?: string
          ms?: number | null
          quest?: string
          sure_ms?: number | null
          sure_turns?: number | null
          tries?: number
          turns?: number | null
          user_id?: string
          wins?: number
        }
        Relationships: [
          {
            foreignKeyName: "quest_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_saves: {
        Row: {
          quest: string
          save: NonNullable<Json>
          saved_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          quest: string
          save: NonNullable<Json>
          saved_at?: string
          user_id: string
        }
        Update: {
          quest?: string
          save?: NonNullable<Json>
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      shard_packs: {
        Row: {
          created_at: string
          shards: number
          told: boolean
          user_id: string
          what: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          shards: number
          told?: boolean
          user_id: string
          what: string
        }
        Update: {
          created_at?: string
          shards?: number
          told?: boolean
          user_id?: string
          what?: string
        }
        Relationships: []
      }
      showcase_special: {
        Row: {
          ends_at: string
          id: boolean
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          id?: boolean
          starts_at: string
        }
        Update: {
          ends_at?: string
          id?: boolean
          starts_at?: string
        }
        Relationships: []
      }
      solo_games: {
        Row: {
          checked: boolean | null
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
          checked?: boolean | null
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
          checked?: boolean | null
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
      weekly_games: {
        Row: {
          created_at: string
          game_id: string
          picked_by: string | null
          week: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_id: string
          picked_by?: string | null
          week: string
        }
        Update: {
          created_at?: string
          game_id?: string
          picked_by?: string | null
          week?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_games_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "published_games"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_gifts: {
        Row: {
          cents: number
          created_at: string
          id: string
          live: boolean
          next_at: string | null
          state: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cents: number
          created_at?: string
          id: string
          live: boolean
          next_at?: string | null
          state: string
          user_id?: string | null
        }
        Update: {
          cents?: number
          created_at?: string
          id?: string
          live?: boolean
          next_at?: string | null
          state?: string
          user_id?: string | null
        }
        Relationships: []
      }
      wizard_answers: {
        Row: {
          created_at: string
          id: string
          is_right: boolean
          made: NonNullable<Json>
          makes: string
          wish: string
          words: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_right?: boolean
          made: NonNullable<Json>
          makes: string
          wish: string
          words?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_right?: boolean
          made?: NonNullable<Json>
          makes?: string
          wish?: string
          words?: string | null
        }
        Relationships: []
      }
      your_games_off: {
        Row: {
          games: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          games?: string[]
          user_id: string
        }
        Update: {
          games?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "your_games_off_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      add_quest_record: {
        Args: {
          _level: string
          _ms: number
          _quest: string
          _tries: number
          _turns: number
          _wins: number
        }
        Returns: undefined
      }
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
      chest_size: { Args: { _cents: number }; Returns: number }
      chest_told: { Args: { _user: string }; Returns: undefined }
      claim_ai_call: {
        Args: { _limit: number; _total: number; _who: string }
        Returns: boolean
      }
      claim_badge: { Args: { _badge: string }; Returns: string }
      claim_first_cover: {
        Args: { _drawing: string; _game: string; _user: string }
        Returns: boolean
      }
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
      clear_staff_notices: { Args: { _about: string }; Returns: undefined }
      community_low: { Args: Record<PropertyKey, never>; Returns: boolean }
      community_shards: { Args: Record<PropertyKey, never>; Returns: number }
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
      delete_account: {
        Args: { _keep_shared: boolean; _user: string }
        Returns: string[]
      }
      earned_badges: {
        Args: { _all_sets: number; c: Json }
        Returns: {
          badge: string
        }[]
      }
      end_training: { Args: { _back: boolean; _user: string }; Returns: Json }
      feature_badge: { Args: { _badge: string }; Returns: string }
      feed_totals: {
        Args: { _from?: number; _least?: number; _to?: number }
        Returns: Json
      }
      fill_chest: { Args: { _user: string }; Returns: number }
      fill_due_chests: { Args: { _most?: number }; Returns: Json }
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
      forum_last_replies: {
        Args: { _ids: string[] }
        Returns: {
          author_id: string
          created_at: string
          topic_id: string
        }[]
      }
      forum_post_reported: {
        Args: { _id: string; _type: string }
        Returns: boolean
      }
      forum_section: {
        Args: { _board: boolean; _category: string }
        Returns: string
      }
      forum_sections: { Args: Record<PropertyKey, never>; Returns: Json }
      friend_played: { Args: { _user: string }; Returns: undefined }
      full_by: { Args: { _user: string }; Returns: string }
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
          turn_email_opt_in: boolean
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
      gift_shards: { Args: { _cents: number }; Returns: number }
      given_by: { Args: { _user: string }; Returns: number }
      has_accepted_terms: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_slur: { Args: { _text: string }; Returns: boolean }
      im_here: { Args: { _who: string }; Returns: undefined }
      is_blocked_either: { Args: { _a: string; _b: string }; Returns: boolean }
      is_former: { Args: { _id: string }; Returns: boolean }
      is_guest: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_match_participant: {
        Args: { _match_id: string; _user_id: string }
        Returns: boolean
      }
      is_npc: { Args: { _id: string }; Returns: boolean }
      keep_best: {
        Args: {
          _level: string
          _ms: number
          _quest: string
          _turns: number
          _user: string
        }
        Returns: undefined
      }
      keep_light: { Args: { _user: string }; Returns: undefined }
      keep_mistake: {
        Args: { _made: Json; _makes: string; _wish: string; _words: string }
        Returns: undefined
      }
      keep_quest_save: {
        Args: { _quest: string; _save: Json }
        Returns: string
      }
      keep_visitor_ask: { Args: { _id: string }; Returns: undefined }
      keep_weekly: {
        Args: {
          _cents: number
          _id: string
          _live: boolean
          _next: string
          _state: string
          _user: string
        }
        Returns: undefined
      }
      latest_update: { Args: Record<PropertyKey, never>; Returns: Json }
      leaders: {
        Args: {
          _badges?: string[]
          _board: string
          _me?: string
          _most?: number
          _staff?: boolean
        }
        Returns: {
          more: number
          place: number
          score: number
          total: number
          user_id: string
        }[]
      }
      level_for: { Args: { _points: number }; Returns: number }
      light_keepers: { Args: { _live: boolean }; Returns: Json }
      light_of: { Args: { _user: string }; Returns: number }
      log_admin_action: {
        Args: {
          _action: string
          _details?: Json
          _target_id: string
          _target_type: string
        }
        Returns: string
      }
      move_given_shards: { Args: { _shards: number }; Returns: number }
      my_ai_credits: { Args: { _user: string }; Returns: number }
      my_giving: { Args: { _live: boolean; _user: string }; Returns: Json }
      my_opponents: { Args: Record<PropertyKey, never>; Returns: string[] }
      next_fill: { Args: Record<PropertyKey, never>; Returns: string }
      next_monday: { Args: Record<PropertyKey, never>; Returns: string }
      note_feed: { Args: { _rows: Json }; Returns: undefined }
      note_friend: { Args: { _code: string; _user: string }; Returns: boolean }
      notice_plays: {
        Args: { _kind: string; _link: string; _maker: string; _name: string }
        Returns: undefined
      }
      offer_redraw: { Args: { _id: string; _user: string }; Returns: boolean }
      on_boards: { Args: { _staff?: boolean }; Returns: string[] }
      open_chest: { Args: { _user: string }; Returns: Json }
      outside_key_of: { Args: { _url: string }; Returns: string }
      outside_link: { Args: { _url: string }; Returns: string }
      paid_shards: { Args: Record<PropertyKey, never>; Returns: number }
      part_when_low: { Args: Record<PropertyKey, never>; Returns: number }
      pay_ask_shards: {
        Args: {
          _each?: number
          _id: string
          _most?: number
          _shards: number
          _user: string
        }
        Returns: Json
      }
      pay_drawing_shards: {
        Args: { _id: string; _shards: number; _user: string }
        Returns: Json
      }
      pay_training: { Args: { _shards: number; _user: string }; Returns: Json }
      player_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          online: number
          players: number
        }[]
      }
      player_page: { Args: { _username: string }; Returns: Json }
      point_sources: { Args: { _user: string }; Returns: Json }
      popular_games: {
        Args: { _most?: number }
        Returns: {
          id: string
          points: number
        }[]
      }
      popular_pieces: {
        Args: { _most?: number }
        Returns: {
          id: string
          points: number
        }[]
      }
      public_forum_threads: {
        Args: {
          _find?: string
          _limit?: number
          _offset?: number
          _section?: string
          _sort?: string
        }
        Returns: Json
      }
      public_forum_topic: { Args: { _id: string }; Returns: Json }
      public_forum_topics: {
        Args: { _category?: string; _limit?: number; _offset?: number }
        Returns: Json
      }
      publish_covered_game: {
        Args: { _game: string; _user: string }
        Returns: Json
      }
      publish_due_announcements: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      put_in_community_chest: {
        Args: { _shards: number; _user: string }
        Returns: Json
      }
      quest_best: {
        Args: {
          _by: string
          _level: string
          _me?: string
          _most?: number
          _quest: string
          _staff?: boolean
        }
        Returns: {
          more: number
          place: number
          score: number
          user_id: string
        }[]
      }
      quest_tops: {
        Args: { _quest?: string; _staff?: boolean }
        Returns: {
          level: string
          quest: string
          score: number
          user_id: string
          way: string
        }[]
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
      return_community_shards: { Args: { _shards: number }; Returns: undefined }
      return_drawing_shards: {
        Args: { _id: string; _shards?: number; _user: string }
        Returns: Json
      }
      return_free_fix: {
        Args: { _id: string; _user: string }
        Returns: undefined
      }
      return_free_redraw: {
        Args: { _id: string; _user: string }
        Returns: undefined
      }
      return_shards: {
        Args: { _daily: number; _extra: number; _user: string }
        Returns: Json
      }
      return_wrong_ask: { Args: { _id: string; _user: string }; Returns: Json }
      right_ask: {
        Args: {
          _id: string
          _made: Json
          _makes: string
          _user: string
          _wish: string
        }
        Returns: undefined
      }
      said_since_joined: {
        Args: { _at: string; _match_id: string }
        Returns: boolean
      }
      set_profile_favorites: {
        Args: { _ids: string[]; _kinds: string[] }
        Returns: undefined
      }
      settle_ask_shards: {
        Args: { _id: string; _price: number; _user: string }
        Returns: Json
      }
      settle_gift: {
        Args: { _all: number; _back: number; _charge: string }
        Returns: boolean
      }
      share_active_match: { Args: { _a: string; _b: string }; Returns: boolean }
      spend_community_shards: { Args: { _shards: number }; Returns: boolean }
      spend_shards: { Args: { _shards: number; _user: string }; Returns: Json }
      staff_wrote_to_me: { Args: { _thread_id: string }; Returns: boolean }
      take_ai_credit: { Args: { _user: string }; Returns: number }
      take_ai_use: {
        Args: { _day_max: number; _month_max?: number; _what: string }
        Returns: string
      }
      take_community_shards: { Args: { _want: number }; Returns: number }
      take_free_fix: { Args: { _id: string; _user: string }; Returns: boolean }
      take_free_redraw: {
        Args: { _id: string; _user: string }
        Returns: string
      }
      take_gift: {
        Args: {
          _cents: number
          _charge: string
          _id: string
          _keep: number
          _live: boolean
          _payment: string
          _show: boolean
          _starts: boolean
          _user: string
          _weekly: string
        }
        Returns: boolean
      }
      take_rate_limit: {
        Args: { _key: string; _max: number; _seconds: number }
        Returns: boolean
      }
      terms_now: {
        Args: Record<PropertyKey, never>
        Returns: Record<string, unknown>
      }
      tidy_player_email: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      works_here: { Args: { _user_id: string }; Returns: boolean }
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
