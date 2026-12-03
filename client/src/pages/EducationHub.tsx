import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Loader2, ExternalLink, Calendar, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import BottomNavigation from "@/components/BottomNavigation";

// News article interface matching the server
interface NewsArticle {
  id: string;
  title: string;
  date: string;
  summary: string;
  source: string;
  link: string;
  category: 'research' | 'treatment' | 'policy' | 'prevention' | 'general';
  relevanceScore: number;
  sourceType?: 'perplexity' | 'rss' | 'pubmed' | 'curated';
}

// Helper to get source type label
function getSourceTypeLabel(sourceType?: string): { label: string; color: string } {
  switch (sourceType) {
    case 'perplexity':
      return { label: 'AI Live', color: 'bg-violet-100 text-violet-700' };
    case 'rss':
      return { label: 'RSS Feed', color: 'bg-blue-100 text-blue-700' };
    case 'pubmed':
      return { label: 'Research', color: 'bg-emerald-100 text-emerald-700' };
    case 'curated':
      return { label: 'Curated', color: 'bg-amber-100 text-amber-700' };
    default:
      return { label: '', color: '' };
  }
}

const EducationHub = () => {
  const { toast } = useToast();
  const [activeCategory, setActiveCategory] = useState("questions");

  // Fetch live kidney health news
  const { 
    data: newsData, 
    isLoading: newsLoading, 
    error: newsError,
    refetch: refetchNews
  } = useQuery({
    queryKey: ["/api/kidney-news"],
    queryFn: async () => {
      const response = await fetch("/api/kidney-news?limit=8");
      if (!response.ok) {
        throw new Error("Failed to fetch news");
      }
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes (renamed from cacheTime in TanStack Query v5)
  });

  // Sample education content for each category
  const educationContent = {
    questions: [
      {
        id: 1,
        title: "Questions Before Starting Dialysis",
        items: [
          "What type of dialysis is best for my lifestyle?",
          "How will dialysis affect my daily routine?",
          "What are the potential side effects?",
          "How long will each dialysis session take?",
          "Can I travel while on dialysis?",
          "What dietary restrictions will I need to follow?",
          "How will dialysis affect my existing medications?",
          "What symptoms should I report immediately?",
        ],
        link: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis",
        linkText: "Learn more about dialysis options",
      },
      {
        id: 2,
        title: "Questions About Your Treatment Plan",
        items: [
          "How often will my treatment plan be reviewed?",
          "What tests will be performed regularly to monitor my kidney function?",
          "How will we know if the treatment is working?",
          "What are my options if this treatment approach isn't effective?",
          "Are there any clinical trials I might be eligible for?",
        ],
        link: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/choosing-treatment",
        linkText: "Explore treatment options guide",
      },
    ],
    treatments: [
      {
        id: 1,
        title: "Medicines That Protect Your Kidneys",
        description: "Medicines that can slow CKD. Some newer ones also lower heart risk.",
        items: [
          {
            name: "ACE inhibitors & ARBs",
            purpose: "Lower blood pressure and protein in the urine, which helps slow kidney damage",
            link: "https://www.kidneyfund.org/treatments/medicines-kidney-disease/angiotensin-converting-enzyme-ace-inhibitors-angiotensin-receptor-blockers-arbs",
          },
          {
            name: "SGLT2 inhibitors",
            purpose: "First made for diabetes, now also used to slow CKD and protect the heart, including in some people without diabetes",
            link: "https://www.kidneyfund.org/treatments/medicines-kidney-disease/sglt2-inhibitors",
          },
          {
            name: "Finerenone (an nsMRA)",
            purpose: "For CKD with type 2 diabetes: lowers the risk of kidney failure and heart problems",
            link: "https://www.kidneyfund.org/treatments/medicines-kidney-disease/non-steroidal-mineralocorticoid-receptor-antagonist-nsmra",
          },
          {
            name: "GLP-1 receptor agonists",
            purpose: "Diabetes and weight medicines; semaglutide is FDA-approved to lower kidney and heart risk in people with type 2 diabetes and CKD",
            link: "https://www.kidneyfund.org/treatments/medicines-kidney-disease/glp-1-ras",
          },
          {
            name: "Diuretics",
            purpose: "Help reduce fluid buildup and swelling",
            link: "https://www.kidneyfund.org/treatments/medicines-kidney-disease/diuretics",
          },
        ],
        resourceLink: "https://www.kidneyfund.org/treatments/medicines-manage-kidney-disease",
        resourceText: "All medicines for kidney disease",
      },
      {
        id: 2,
        title: "Treating CKD Complications",
        description: "Medicines for problems that often come with CKD",
        items: [
          {
            name: "Phosphate binders",
            purpose: "Taken with meals to lower phosphorus in your blood",
            link: "https://www.kidneyfund.org/living-kidney-disease/health-problems-caused-kidney-disease/high-phosphorus-hyperphosphatemia",
          },
          {
            name: "Active vitamin D and related medicines",
            purpose: "Help control parathyroid hormone and protect your bones",
            link: "https://www.kidneyfund.org/living-kidney-disease/health-problems-caused-kidney-disease/secondary-hyperparathyroidism-symptoms-causes-treatment",
          },
          {
            name: "Anemia treatments",
            purpose: "Iron, and medicines that help your body make red blood cells (ESAs)",
            link: "https://www.kidneyfund.org/living-kidney-disease/health-problems-caused-kidney-disease/anemia-symptoms-causes-and-treatments",
          },
        ],
        resourceLink: "https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/managing",
        resourceText: "Managing CKD (NIDDK)",
      },
      {
        id: 3,
        title: "Treatment Options for Kidney Failure",
        description: "Every option below is a valid choice. Your care team can help you weigh them.",
        items: [
          {
            name: "In-center hemodialysis",
            purpose: "A machine cleans your blood at a dialysis center, usually 3 times a week",
            link: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis",
          },
          {
            name: "Home dialysis (peritoneal or home hemodialysis)",
            purpose: "Dialysis done at home after training, which often means a more flexible schedule",
            link: "https://www.kidney.org/treatment-support/dialysis/home-dialysis",
          },
          {
            name: "Peritoneal dialysis",
            purpose: "Uses the lining of your belly to filter your blood, usually at home or overnight",
            link: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/peritoneal-dialysis",
          },
          {
            name: "Kidney transplant",
            purpose: "A kidney from a living or deceased donor. Getting on the waitlist early, or finding a living donor, can shorten the wait",
            link: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/kidney-transplant",
          },
          {
            name: "Conservative kidney management",
            purpose: "Care focused on symptoms and quality of life, without dialysis or transplant",
            link: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/conservative-management",
          },
        ],
        resourceLink: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/choosing-treatment",
        resourceText: "Choosing a treatment (NIDDK)",
      },
    ],
    advocacy: [
      {
        id: 1,
        title: "Preparing for Your Nephrology Visit",
        steps: [
          "Keep a symptom journal to share with your doctor",
          "Bring a complete list of all medications and supplements",
          "Prepare specific questions in advance",
          "Consider bringing a friend or family member for support",
          "Request a summary of your lab results before the appointment",
          "Take notes during the visit",
          "Ask for clarification if you don't understand something",
          "Discuss any concerns about treatment side effects",
        ],
        resourceLink: "https://www.kidneyfund.org/treatments/your-kidney-care-team",
        resourceText: "Working with your kidney care team",
      },
      {
        id: 2,
        title: "Insurance and Financial Advocacy",
        steps: [
          "Understand your insurance coverage for kidney treatments",
          "Research financial assistance programs",
          "Appeal denied claims when necessary",
          "Request itemized billing statements",
          "Consult with a hospital financial counselor",
          "Learn about Medicare coverage for kidney disease",
          "Track all medical expenses for tax purposes",
        ],
        resourceLink: "https://www.kidneyfund.org/get-assistance",
        resourceText: "Financial assistance resources",
      },
    ],
  };

  const handleResourceClick = (title: string) => {
    toast({
      title: "Resource Saved",
      description: `"${title}" has been saved to your resources.`,
    });
  };

  return (
    <div className="container max-w-md mx-auto pb-20 pt-4">
      <h1 className="text-2xl font-bold text-primary mb-4">Education & Advocacy Hub</h1>
      
      <Tabs defaultValue="questions" value={activeCategory} onValueChange={setActiveCategory}>
        <TabsList className="grid grid-cols-2 sm:grid-cols-4 mb-4">
          <TabsTrigger value="questions">Questions</TabsTrigger>
          <TabsTrigger value="treatments">Treatments</TabsTrigger>
          <TabsTrigger value="news">News</TabsTrigger>
          <TabsTrigger value="advocacy">Advocacy</TabsTrigger>
        </TabsList>
        
        {/* Questions to Ask Tab */}
        <TabsContent value="questions" className="space-y-4">
          <h2 className="text-xl font-semibold">Suggested Questions</h2>
          <p className="text-sm text-neutral-600 mb-4">
            Being prepared with the right questions can help you get the most out of your medical appointments.
          </p>
          
          {educationContent.questions.map((section) => (
            <Card key={section.id}>
              <CardHeader>
                <CardTitle className="text-lg">{section.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-2">
                  {section.items.map((item, idx) => (
                    <li key={idx} className="text-sm">{item}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {section.link && (
                    <a 
                      href={section.link} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary text-sm hover:underline flex items-center"
                    >
                      <span className="material-icons text-sm mr-1">info</span>
                      {section.linkText || "Learn more"}
                    </a>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleResourceClick(section.title)}
                  >
                    <span className="material-icons text-sm mr-1">bookmark</span>
                    Save for Appointment
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
        
        {/* Treatment Options Tab */}
        <TabsContent value="treatments" className="space-y-4">
          <h2 className="text-xl font-semibold">Treatment Options</h2>
          <p className="text-sm text-neutral-600 mb-4">
            Understanding your treatment options helps you make informed decisions with your healthcare team.
            This is general information. Don't start, stop, or change a medicine without talking to your care team.
          </p>
          <p className="text-xs text-neutral-500 mb-4">Last reviewed December 2026.</p>
          
          {educationContent.treatments.map((treatment) => (
            <Card key={treatment.id}>
              <CardHeader>
                <CardTitle className="text-lg">{treatment.title}</CardTitle>
                <CardDescription>{treatment.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {treatment.items.map((item, idx) => (
                    <div key={idx} className="pb-2">
                      <h4 className="font-medium">
                        {item.link ? (
                          <a 
                            href={item.link} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-primary hover:underline flex items-center"
                          >
                            {item.name}
                            <span className="material-icons text-xs ml-1">open_in_new</span>
                          </a>
                        ) : (
                          item.name
                        )}
                      </h4>
                      <p className="text-sm text-neutral-600">{item.purpose}</p>
                      {idx < treatment.items.length - 1 && <Separator className="mt-2" />}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {treatment.resourceLink && (
                    <a 
                      href={treatment.resourceLink} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary text-sm hover:underline flex items-center"
                    >
                      <span className="material-icons text-sm mr-1">medical_information</span>
                      {treatment.resourceText || "More information"}
                    </a>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleResourceClick(treatment.title)}
                  >
                    <span className="material-icons text-sm mr-1">bookmark</span>
                    Save Information
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
        
        {/* Latest Kidney Health News Tab */}
        <TabsContent value="news" className="space-y-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold">Latest Kidney Health News</h2>
              <p className="text-sm text-neutral-600">
                Current developments in kidney disease research, treatments, and policy updates.
              </p>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => refetchNews()}
              disabled={newsLoading}
              className="flex items-center gap-2"
            >
              {newsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
              Refresh
            </Button>
          </div>

          {newsLoading && (
            <div className="flex justify-center items-center py-8">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              <span className="text-sm text-neutral-600">Fetching latest news...</span>
            </div>
          )}

          {newsError && (
            <Card className="border-destructive/20">
              <CardContent className="pt-6">
                <p className="text-sm text-destructive">
                  Unable to fetch the latest news. Please check your connection and try again.
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="mt-3"
                  onClick={() => refetchNews()}
                >
                  Try Again
                </Button>
              </CardContent>
            </Card>
          )}

          {newsData?.success && newsData.articles.length > 0 && (
            <div className="space-y-4">
              <div className="text-xs text-neutral-500 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Calendar className="w-3 h-3" />
                  Last updated: {new Date(newsData.lastUpdated).toLocaleString()}
                  <span className="px-2 py-1 bg-primary/10 text-primary rounded-full text-xs">
                    {newsData.count} articles
                  </span>
                </div>
                {newsData.sources && (
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-neutral-400">Sources:</span>
                    {newsData.sources.map((source: string, idx: number) => (
                      <span key={idx} className="px-2 py-0.5 bg-neutral-100 text-neutral-600 rounded text-xs">
                        {source}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              
              {newsData.articles.map((article: NewsArticle) => (
                <Card key={article.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg leading-tight pr-2">{article.title}</CardTitle>
                      <div className="flex items-center gap-1 flex-shrink-0 flex-wrap">
                        {article.sourceType && getSourceTypeLabel(article.sourceType).label && (
                          <span className={`text-xs px-2 py-0.5 rounded ${getSourceTypeLabel(article.sourceType).color}`}>
                            {getSourceTypeLabel(article.sourceType).label}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-1 rounded-full capitalize ${
                          article.category === 'research' ? 'bg-blue-50 text-blue-700' :
                          article.category === 'treatment' ? 'bg-green-50 text-green-700' :
                          article.category === 'policy' ? 'bg-purple-50 text-purple-700' :
                          article.category === 'prevention' ? 'bg-orange-50 text-orange-700' :
                          'bg-neutral-50 text-neutral-700'
                        }`}>
                          {article.category}
                        </span>
                      </div>
                    </div>
                    <CardDescription className="flex items-center gap-2">
                      <Calendar className="w-3 h-3" />
                      {article.date} • {article.source}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-neutral-700 mb-3 leading-relaxed">{article.summary}</p>
                    <div className="flex justify-between items-center">
                      <a 
                        href={article.link} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center text-primary text-sm hover:underline transition-colors"
                      >
                        <ExternalLink className="w-4 h-4 mr-1" />
                        Read Full Article
                      </a>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleResourceClick(article.title)}
                        className="text-neutral-600 hover:text-primary"
                      >
                        <span className="material-icons text-sm">bookmark_add</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {newsData?.success && newsData.articles.length === 0 && (
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-sm text-neutral-600">No news articles available at the moment.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
        
        {/* Self Advocacy Tips Tab */}
        <TabsContent value="advocacy" className="space-y-4">
          <h2 className="text-xl font-semibold">Self-Advocacy Tips</h2>
          <p className="text-sm text-neutral-600 mb-4">
            Learn how to effectively advocate for yourself in your kidney health journey.
          </p>
          
          {educationContent.advocacy.map((resource) => (
            <Card key={resource.id}>
              <CardHeader>
                <CardTitle className="text-lg">{resource.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal pl-5 space-y-2">
                  {resource.steps.map((step, idx) => (
                    <li key={idx} className="text-sm">{step}</li>
                  ))}
                </ol>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {resource.resourceLink && (
                    <a 
                      href={resource.resourceLink} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary text-sm hover:underline flex items-center"
                    >
                      <span className="material-icons text-sm mr-1">help_center</span>
                      {resource.resourceText || "Get help"}
                    </a>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleResourceClick(resource.title)}
                  >
                    <span className="material-icons text-sm mr-1">bookmark</span>
                    Save Tips
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
      
      <BottomNavigation />
    </div>
  );
};

export default EducationHub;