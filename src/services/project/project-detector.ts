import * as fs from 'fs';
import * as path from 'path';

export type ProjectType = 'android' | 'ios' | 'spring' | 'general';

export interface ProjectInfo {
  type: ProjectType;
  name: string;
  path: string;
  language: string[];
  framework?: string;
  buildSystem?: string;
  packageName?: string;
}

export class ProjectDetector {
  static async detectProject(projectPath: string): Promise<ProjectInfo> {
    const files = await this.listFiles(projectPath);
    const type = this.identifyProjectType(files, projectPath);
    const name = path.basename(projectPath);

    const info: ProjectInfo = {
      type,
      name,
      path: projectPath,
      language: this.detectLanguages(files),
    };

    // Add type-specific information
    if (type === 'android') {
      info.framework = 'Android';
      info.buildSystem = files.some(f => f.includes('build.gradle.kts')) ? 'Gradle (Kotlin)' : 'Gradle';
      info.packageName = await this.extractAndroidPackage(projectPath);
    } else if (type === 'ios') {
      info.framework = 'iOS';
      info.buildSystem = files.some(f => f.endsWith('.xcworkspace')) ? 'Xcode (CocoaPods)' : 'Xcode';
      info.packageName = await this.extractiOSBundleId(projectPath);
    } else if (type === 'spring') {
      info.framework = 'Spring Boot';
      info.buildSystem = files.some(f => f.includes('pom.xml')) ? 'Maven' : 'Gradle';
      info.packageName = await this.extractSpringPackage(projectPath);
    }

    return info;
  }

  private static identifyProjectType(files: string[], projectPath: string): ProjectType {
    // Android detection
    if (
      files.some(f => f.includes('AndroidManifest.xml')) ||
      files.some(f => f.includes('build.gradle')) && files.some(f => f.includes('app/src/main'))
    ) {
      return 'android';
    }

    // iOS detection
    if (
      files.some(f => f.endsWith('.xcodeproj')) ||
      files.some(f => f.endsWith('.xcworkspace')) ||
      files.some(f => f.includes('Info.plist') && f.includes('.app'))
    ) {
      return 'ios';
    }

    // Spring detection
    if (
      files.some(f => f.includes('application.properties') || f.includes('application.yml')) &&
      (files.some(f => f.includes('pom.xml')) || files.some(f => f.includes('build.gradle')))
    ) {
      // Check for Spring annotations in Java files
      const javaFiles = files.filter(f => f.endsWith('.java'));
      if (javaFiles.length > 0) {
        return 'spring';
      }
    }

    return 'general';
  }

  private static detectLanguages(files: string[]): string[] {
    const languages = new Set<string>();

    const extensions = {
      '.java': 'Java',
      '.kt': 'Kotlin',
      '.swift': 'Swift',
      '.m': 'Objective-C',
      '.h': 'C/C++ Header',
      '.cpp': 'C++',
      '.c': 'C',
      '.js': 'JavaScript',
      '.ts': 'TypeScript',
      '.py': 'Python',
      '.xml': 'XML',
    };

    files.forEach(file => {
      const ext = path.extname(file);
      if (extensions[ext as keyof typeof extensions]) {
        languages.add(extensions[ext as keyof typeof extensions]);
      }
    });

    return Array.from(languages);
  }

  private static async listFiles(dir: string, fileList: string[] = []): Promise<string[]> {
    const files = await fs.promises.readdir(dir);

    for (const file of files) {
      const filePath = path.join(dir, file);
      const stat = await fs.promises.stat(filePath);

      if (stat.isDirectory()) {
        // Skip common directories
        if (!['node_modules', '.git', 'build', 'dist', '.gradle', 'DerivedData'].includes(file)) {
          await this.listFiles(filePath, fileList);
        }
      } else {
        fileList.push(filePath);
      }
    }

    return fileList;
  }

  private static async extractAndroidPackage(projectPath: string): Promise<string | undefined> {
    try {
      const manifestPath = this.findFile(projectPath, 'AndroidManifest.xml');
      if (manifestPath) {
        const content = await fs.promises.readFile(manifestPath, 'utf-8');
        const match = content.match(/package="([^"]+)"/);
        return match?.[1];
      }
    } catch (error) {
      console.error('Error extracting Android package:', error);
    }
    return undefined;
  }

  private static async extractiOSBundleId(projectPath: string): Promise<string | undefined> {
    try {
      const plistPath = this.findFile(projectPath, 'Info.plist');
      if (plistPath) {
        const content = await fs.promises.readFile(plistPath, 'utf-8');
        const match = content.match(/<key>CFBundleIdentifier<\/key>\s*<string>([^<]+)<\/string>/);
        return match?.[1];
      }
    } catch (error) {
      console.error('Error extracting iOS bundle ID:', error);
    }
    return undefined;
  }

  private static async extractSpringPackage(projectPath: string): Promise<string | undefined> {
    try {
      const files = await this.listFiles(projectPath);
      const mainClass = files.find(f => f.includes('Application.java') || f.includes('App.java'));

      if (mainClass) {
        const content = await fs.promises.readFile(mainClass, 'utf-8');
        const match = content.match(/package\s+([^;]+);/);
        return match?.[1];
      }
    } catch (error) {
      console.error('Error extracting Spring package:', error);
    }
    return undefined;
  }

  private static findFile(dir: string, fileName: string): string | null {
    try {
      const files = fs.readdirSync(dir);

      for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
          if (!['node_modules', '.git', 'build'].includes(file)) {
            const found = this.findFile(filePath, fileName);
            if (found) return found;
          }
        } else if (file === fileName) {
          return filePath;
        }
      }
    } catch (error) {
      // Ignore errors
    }
    return null;
  }
}
