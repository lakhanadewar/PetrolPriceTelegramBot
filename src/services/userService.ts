import { supabase } from './supabaseService';

export interface UserPreferences {
  id: number;
  telegram_id: number;
  city: string | null;
  language: string;
  created_at: string;
  updated_at: string;
}

export class UserService {
  /**
   * Retrieves a user by their Telegram ID.
   */
  static async getUserByTelegramId(telegramId: number): Promise<UserPreferences | null> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('telegram_id', telegramId)
        .maybeSingle();

      if (error) {
        console.error(`[UserService] Error fetching user ${telegramId}:`, error.message);
        throw error;
      }

      return data;
    } catch (error) {
      console.error(`[UserService] Exception in getUserByTelegramId for ${telegramId}:`, error);
      return null;
    }
  }

  /**
   * Creates a new user or updates language if already exists.
   */
  static async createUser(telegramId: number, language = 'en'): Promise<UserPreferences> {
    try {
      const { data, error } = await supabase
        .from('users')
        .upsert(
          { telegram_id: telegramId, language },
          { onConflict: 'telegram_id' }
        )
        .select()
        .single();

      if (error) {
        console.error(`[UserService] Error creating user ${telegramId}:`, error.message);
        throw error;
      }

      return data;
    } catch (error) {
      console.error(`[UserService] Exception in createUser for ${telegramId}:`, error);
      throw error;
    }
  }

  /**
   * Updates or sets a user's preferred city.
   * If the user doesn't exist, they are created.
   */
  static async updateUserCity(telegramId: number, city: string): Promise<UserPreferences> {
    try {
      const { data, error } = await supabase
        .from('users')
        .upsert(
          { telegram_id: telegramId, city: city.toLowerCase().trim() },
          { onConflict: 'telegram_id' }
        )
        .select()
        .single();

      if (error) {
        console.error(`[UserService] Error updating city for ${telegramId}:`, error.message);
        throw error;
      }

      return data;
    } catch (error) {
      console.error(`[UserService] Exception in updateUserCity for ${telegramId}:`, error);
      throw error;
    }
  }

  /**
   * Updates a user's language preference.
   */
  static async updateUserLanguage(telegramId: number, language: string): Promise<UserPreferences> {
    try {
      const { data, error } = await supabase
        .from('users')
        .upsert(
          { telegram_id: telegramId, language },
          { onConflict: 'telegram_id' }
        )
        .select()
        .single();

      if (error) {
        console.error(`[UserService] Error updating language for ${telegramId}:`, error.message);
        throw error;
      }

      return data;
    } catch (error) {
      console.error(`[UserService] Exception in updateUserLanguage for ${telegramId}:`, error);
      throw error;
    }
  }
}
